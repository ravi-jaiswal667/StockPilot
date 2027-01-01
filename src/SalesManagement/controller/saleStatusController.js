const prisma = require("../../config/prisma");

const confirmSaleStatus = async (req, res) => {
    try {
        const id = Number(req.params.saleId);
        // First validate all the saleItems On the basis of currentStock in inventory and revoke the items that are not available
        const result = await prisma.$transaction(async (tx) => {
            const sale = await tx.sale.findUnique({
                where: { id },
                include: { saleItems: true }
            });

            if (!sale) {
                throw new Error("Sale not found");
            }

            if (sale.saleStatus !== "DRAFT") {
                throw new Error("Only DRAFT sales can be confirmed");
            }
            // Use map
            const productQuantity = new Map();
            for (const item of sale.saleItems) {
                const previousQuantity = productQuantity.get(item.productId) || 0;
                productQuantity.set(item.productId, previousQuantity + item.quantity);
            }
            for (const [productId, requiredQuantity] of productQuantity) {
                const inventory = await tx.inventory.findUnique({
                    where: { productId },
                    select: {
                        currentStock: true,
                        reservedStock: true
                    }
                });
                if (!inventory) {
                    throw new Error(`Inventory not found for product ${productId}`);
                }

                const availableStock = inventory.currentStock - inventory.reservedStock;
                if (requiredQuantity > availableStock) {
                    throw new Error(`Insufficient stock for product ${productId}!!`);
                }
            }
            // Now we have sufficient stock available for each saleItem -> reservedStock & confirm the sale
            for (const [productId, requiredQuantity] of productQuantity) {
                await tx.inventory.update({
                    where: { productId },
                    data: { reservedStock: { increment: requiredQuantity } }
                })
            }
            const confirmedSale = await tx.sale.update({
                where: { id },
                data: { saleStatus: 'CONFIRMED' }
            })
            return confirmedSale;
        });

        return res.status(200).json({
            success: true,
            data: result
        })
    }
    catch (err) {
        console.error(`Error while confirming the Sale, ${err}`);
        return res.status(201).json({
            success: false,
            message: `Error while confirming the Sale, ${err}`
        })
    }
}

// Now Handle Delivery of the sale
const handleOrderDelivery = async (req, res) => {
    try {
        const id = Number(req.params.saleId);
        const items = req.body.items;
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Delivery items are required"
            });
        }
        const result = await prisma.$transaction(async (tx) => {
            // Create delivery Map
            const delivery = new Map();
            for (const item of items) {
                const saleItemId = Number(item.saleItemId);
                const quantity = Number(item.deliveredQuantity);
                const serialNumbers = item.serialNumbers;
                if (!Number.isInteger(saleItemId) ||
                    !Number.isInteger(quantity) || quantity <= 0) {
                    throw new Error("Invalid delivery item");
                }
                if (!Array.isArray(serialNumbers) || serialNumbers.length !== quantity) {
                    throw new Error("Invalid serialNumbers or serialNumbers lesser than quantity!!");
                }
                const previous = delivery.get(saleItemId) || {
                    quantity: 0,
                    serialNumbers: []
                };
                delivery.set(saleItemId, {
                    quantity: previous.quantity + quantity,
                    serialNumbers: [...previous.serialNumbers, ...serialNumbers]
                }
                );
            }
            const sale = await tx.sale.findUnique({
                where: { id },
                include: {
                    saleItems: true
                }
            });
            if (!sale) {
                throw new Error("Sale not found");
            }
            if (!["CONFIRMED", "PARTIALLY_DELIVERED"].includes(sale.saleStatus)) {
                throw new Error("Sale cannot be delivered in its current status");
            }
            const saleItems = sale.saleItems;
            if (saleItems.length === 0) {
                throw new Error(`This sale has no items to deliver!!`);
            }
            // Validate that every supplied SaleItem belongs to this sale
            for (const saleItemId of delivery.keys()) {
                if (!saleItems.some(item => item.id === saleItemId)) {
                    throw new Error(`SaleItem ${saleItemId} does not belong to this sale`);
                }
            }
            for (const item of saleItems) {
                const saleItemId = item.id;
                const deliveredData = delivery.get(saleItemId);
                if (!deliveredData) continue;
                const deliveredQuantity = deliveredData.quantity;
                const newSerialNumbers = deliveredData.serialNumbers;
                const remainingQuantity = item.quantity - item.deliveredQuantity;
                if (deliveredQuantity > remainingQuantity) {
                    throw new Error(`Delivered ${deliveredQuantity - remainingQuantity} more products than requested for saleItem with id ${saleItemId}!!`);
                }
                // Update the Inventory Transaction
                await tx.inventoryTransaction.create({
                    data: {
                        productId: item.productId,
                        type: 'OUT',
                        quantityChange: deliveredQuantity,
                        reference: 'SALE',
                        saleId: id,
                    }
                })
                // Update the Inventory
                await tx.inventory.update({
                    where: { productId: item.productId },
                    data: {
                        productId: item.productId,
                        currentStock: { decrement: deliveredQuantity },
                        reservedStock: { decrement: deliveredQuantity }
                    }
                })
                // update the current saleItem -> item
                await tx.saleItem.update({
                    where: { id: saleItemId },
                    data: { deliveredQuantity: { increment: deliveredQuantity } }
                })
                // 1. Check serial numbers are unique
                if (new Set(newSerialNumbers).size !== newSerialNumbers.length) {
                    throw new Error("Duplicate serial numbers entered by staff");
                }

                // 2. Check serial count matches delivery quantity
                if (newSerialNumbers.length !== deliveredQuantity) {
                    throw new Error("Serial number count must match delivered quantity");
                }

                // 3. Fetch available serial numbers
                const productSerialsOfCurrentSaleItem = await tx.productSerial.findMany({
                    where: {
                        serialNumber: {
                            in: newSerialNumbers
                        },
                        productId: item.productId,
                        status: "IN_STOCK",
                        saleItemId: null
                    }
                });
                console.log("productSerialsOfCurrentSaleItem", productSerialsOfCurrentSaleItem)
                // 4. Verify all requested serial numbers are available
                if (productSerialsOfCurrentSaleItem.length !== newSerialNumbers.length) {
                    throw new Error(
                        "Some serial numbers are invalid, unavailable, or belong to another product"
                    );
                }

                // Update the productSerial for each saleItem from "items" object
                const product = await tx.product.findUnique({
                    where: { id: item.productId }
                })
                const warrantyStart = new Date();
                const warrantyEnd = new Date(warrantyStart);
                warrantyEnd.setMonth(warrantyEnd.getMonth() + product.warrantyDurationMonths)
                const productSerial = await tx.productSerial.updateMany({
                    where: {
                        id: {
                            in: productSerialsOfCurrentSaleItem.map(serial => serial.id)
                        }
                    },
                    data: {
                        customerId: sale.customerId,
                        saleItemId: saleItemId,
                        warrantyStart: warrantyStart,
                        warrantyEnd: warrantyEnd,
                        status: "SOLD"
                    }
                })
            }
            // Now change the sale status
            const allSaleItems = await tx.saleItem.findMany({
                where: { saleId: id }
            });
            const allDelivered = allSaleItems.every(item => item.deliveredQuantity >= item.quantity);
            const updatedSale = await tx.sale.update({
                where: { id },
                data: {
                    saleStatus: allDelivered ? 'DELIVERED' : 'PARTIALLY_DELIVERED'
                },
                include: { saleItems: true }
            })

            return updatedSale;
        });
        return res.status(200).json({
            success: true,
            data: result
        })
    }
    catch (err) {
        console.error(`Error while Delivery of the Sale, ${err}`);
        return res.status(201).json({
            success: false,
            message: `Error while Delivery of the Sale, ${err}`
        })
    }
}

module.exports = { confirmSaleStatus, handleOrderDelivery };

