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
        // Create delivery Map
        const delivery = new Map();
        for (const item of items) {
            const saleItemId = Number(item.saleItemId);
            const quantity = Number(item.deliveredQuantity);
            if (!Number.isInteger(saleItemId) ||
                !Number.isInteger(quantity) || quantity <= 0) {
                throw new Error("Invalid delivery item");
            }
            const previous = delivery.get(saleItemId) || 0;
            delivery.set(saleItemId, previous + quantity);
        }
        const result = await prisma.$transaction(async (tx) => {
            const sale = await tx.sale.findUnique({
                where: { id },
                include: { saleItems: true }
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
                const deliveredQuantity = delivery.get(saleItemId) || 0;
                if (deliveredQuantity === 0) continue;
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
            }
            // Now change the sale status
            const allSaleItems = await tx.saleItem.findMany({
                where: { saleId: id }
            })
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
