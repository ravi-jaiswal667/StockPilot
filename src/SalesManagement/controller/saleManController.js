const prisma = require("../../config/prisma");

const createSell = async (req, res) => {
    try {
        const { customerId, invoiceNumber } = req.body;
        const customer = await prisma.customer.findUnique({
            where: { id: Number(customerId) }
        })
        if (!customer) {
            return res.status(401).json({
                success: false,
                message: `Customer with customer id ${customerId} does not exist!!`
            })
        }
        const sell = await prisma.sale.create({
            data: { customerId, invoiceNumber }
        });
        return res.status(201).json({
            success: true,
            sell: sell
        })
    }
    catch (err) {
        console.error(`Error while creating sell, ${err}`);
        res.status(400).json({
            success: false,
            error: err
        })
    }
}

const getAllSells = async (req, res) => {
    try {
        const sells = await prisma.sale.findMany();
        return res.status(201).json({
            success: true,
            sell: sells
        })
    }
    catch (err) {
        console.error(`Error while getting the sells, ${err}`);
        res.status(400).json({
            success: false,
            error: err
        })
    }
}

// CRUD operation on the Sale
const createSaleItem = async (req, res) => {
    try {
        const saleId = Number(req.params.saleId);
        const { productId, quantity, rate } = req.body;
        const result = await prisma.$transaction(async (tx) => {
            const isSaleExist = await tx.sale.findUnique({
                where: { id: saleId }
            })
            if (!isSaleExist) {
                throw new Error("Sale does not exist");
            }

            if (isSaleExist.saleStatus !== "DRAFT") {
                throw new Error("Cannot modify a confirmed sale");
            }
            const availableStock = await tx.inventory.findUnique({
                where: { productId: productId }
            })
            if (!availableStock) {
                throw new Error(`Product with id ${productId} is not available currently on the shop!!`);
            }
            if (availableStock.currentStock < quantity) {
                throw new Error(`Insufficient stock for Product with id ${productId}`);
            }
            const itemCost = rate * quantity;
            // create sale item
            const saleItem = await tx.saleItem.create({
                data: { saleId, productId, quantity, rate, itemCost, deliveredQuantity: 0 }
            });
            // update total sale
            await tx.sale.update({
                where: { id: saleId },
                data: {
                    totalAmount: { increment: itemCost }
                }
            })
            return saleItem;
        })
        return res.status(201).json({
            success: true,
            data: result
        });
    }
    catch (err) {
        console.error(`Error while creating saleItem, ${err}`);
        res.status(400).json({
            success: false,
            error: err
        })
    }
}

const updateSaleItem = async (req, res) => {
    try {
        const id = Number(req.params.saleItemId);
        const allowFields = ["rate", "quantity"];
        const data = {};
        for (const field of allowFields) {
            if (req.body[field] !== undefined) {
                console.log("req.body[field]", req.body[field]);
                data[field] = req.body[field];
            }
        }
        if (Object.keys(data).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided for update!!"
            });
        }
        const result = await prisma.$transaction(async (tx) => {
            const findSaleItem = await tx.saleItem.findUnique({
                where: { id }
            });
            if (!findSaleItem) {
                throw new Error(`SaleItem with id ${id} not exists!!`);
            }
            // Find the associated sale
            const sale = await tx.sale.findUnique({
                where: { id: findSaleItem.saleId }
            })
            // console.log("sale", sale);
            if (!sale || sale.saleStatus !== 'DRAFT') {
                throw new Error("Only sale with DRAFT status can be updated!!");
            }
            const newRate = data.rate ?? Number(findSaleItem.rate);
            const newQuantity = data.quantity ?? Number(findSaleItem.quantity);
            if (!Number.isFinite(newRate) || newRate < 0 || !Number.isInteger(newQuantity) || newQuantity <= 0) {
                throw new Error("Invalid rate or quantity!!");
            }
            const prevItemCost = findSaleItem.itemCost;
            const newItemCost = newRate * newQuantity;
            data["itemCost"] = newItemCost;
            // update saleItem
            const updatedSaleItem = await tx.saleItem.update({
                where: { id: id },
                data
            });
            // update totalAmount in the Sale
            await tx.sale.update({
                where: { id: findSaleItem.saleId },
                data: {
                    totalAmount: { increment: newItemCost - prevItemCost }
                }
            })
            // console.log("findSaleItem.saleId", findSaleItem.saleId);
            // const updatedSale = await tx.sale.findUnique({
            //     where: { id: Number(findSaleItem.saleId) }
            // })
            // console.log("updatedSale", updatedSale);
            return updatedSaleItem;
        });
        return res.status(200).json({
            success: true,
            data: result
        })
    }
    catch (err) {
        console.error(`Error while updating saleItem, ${err}`);
        res.status(400).json({
            success: false,
            error: err
        })
    }
}

const deleteSaleItem = async (req, res) => {
    try {
        const id = Number(req.params.saleItemId);
        const result = await prisma.$transaction(async (tx) => {
            const isSaleItemExists = await tx.saleItem.findUnique({
                where: { id }
            })
            if (!isSaleItemExists) {
                throw new Error(`SaleItem with id ${id} not exists!!`);
            }
            // Find the associated sale
            const sale = await tx.sale.findUnique({
                where: { id: isSaleItemExists.saleId }
            })
            if (!sale || sale.saleStatus !== "DRAFT") {
                throw new Error("Only sale with DRAFT status can be updated!!");
            }
            const deletedSaleItem = await tx.saleItem.delete({
                where: { id: id }
            });
            const itemCost = Number(deletedSaleItem.itemCost);
            // update sale totalAmount
            await tx.sale.update({
                where: { id: isSaleItemExists.saleId },
                data: { totalAmount: { decrement: itemCost } }
            })
            return deletedSaleItem;
        });
        return res.status(200).json({
            success: true,
            data: result
        })
    }
    catch (err) {
        console.error(`Error while deleting saleItem, ${err}`);
        return res.status(400).json({
            success: false,
            error: err
        })
    }
}

const fetchAnySaleItem = async (req, res) => {
    try {
        const id = Number(req.params.saleItemId);
        const fetchedSaleItem = await prisma.saleItem.findUnique({
            where: { id: id }
        });
        if (!fetchedSaleItem) {
            return res.status(201).json({
                success: false,
                message: `SaleItem with id ${id} not exists!!`
            })
        }
        return res.status(200).json({
            success: true,
            fetchedSaleItem: fetchedSaleItem
        })
    }
    catch (err) {
        console.error(`Error while fetching saleItem, ${err}`);
        return res.status(400).json({
            success: false,
            error: err
        })
    }
}

module.exports = {
    createSell, createSaleItem, updateSaleItem
    , deleteSaleItem, fetchAnySaleItem, getAllSells
};
