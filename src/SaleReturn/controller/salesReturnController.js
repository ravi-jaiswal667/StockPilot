const prisma = require("../../config/prisma");

const getSaleByInvoice = async (req, res) => {
    try {
        const invoiceNumber = req.params.invoice;// invoiceNumber & return products detail will be provided by customer through request
        const sale = await prisma.sale.findUnique({
            where: { invoiceNumber: invoiceNumber }
        });
        if (!sale) {
            return res.status(500).json({
                success: false,
                message: `Sale does not exist with invoiceNumber ${invoiceNumber}!!`
            })
        }
        return res.status(201).json({
            success: true,
            sale: sale
        })
    }
    catch (err) {
        console.error(`Error while getSaleByInvoice!!`, err);
        return res.status(201).json({
            success: false,
            message: `Error while getSaleByInvoice ${err}!!`
        })
    }
}

const createSaleReturn = async (req, res) => {
    try {
        const { saleItemId, returnQuantity, reason } = req.body;
        const saleItem = await prisma.saleItem.findUnique({
            where: { id: Number(saleItemId) },
            include: {
                sale: true,
                saleReturns: true
            }
        });

        if (!saleItem) {
            return res.status(404).json({
                success: false,
                message: "Sale item not found"
            });
        }
        const alreadyReturned = saleItem.saleReturns.reduce(
            (total, item) => total + item.returnQuantity,
            0
        );

        const remainingQuantity = saleItem.deliveredQuantity - alreadyReturned;

        if (returnQuantity <= 0 || returnQuantity > remainingQuantity) {
            return res.status(400).json({
                success: false,
                message: "Invalid return quantity"
            });
        }
        const newReturn = await prisma.saleReturn.create({
            data: {
                saleId: saleItem.saleId,
                saleItemId: saleItem.id,
                returnQuantity: Number(returnQuantity),
                damagedProductQuantity: 0,
                reason,
                refundAmount: saleItem.rate.mul(returnQuantity),
                refundStatus: "PENDING",
                damagedProductStatus: "PICKED"
            }
        });
        return res.status(201).json({
            success: true,
            saleReturn: newReturn
        });
    } catch (err) {
        console.error("Error creating sale return:", err);
        return res.status(500).json({
            success: false,
            message: "Unable to create sale return"
        });
    }
};

const receiveReturnedProduct = async (req, res) => {
    try {
        const saleReturnId = Number(req.params.saleReturnId);
        const damagedProductQuantity = Number(
            req.body.damagedProductQuantity
        );

        if (
            !Number.isInteger(damagedProductQuantity) ||
            damagedProductQuantity < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid damaged product quantity"
            });
        }

        const result = await prisma.$transaction(async (tx) => {

            const saleReturn = await tx.saleReturn.findUnique({
                where: { id: saleReturnId },
                include: {
                    saleItem: true
                }
            });

            if (!saleReturn) {
                throw new Error("SALE_RETURN_NOT_FOUND");
            }

            if (saleReturn.damagedProductStatus === "RECEIVED") {
                throw new Error("RETURN_ALREADY_RECEIVED");
            }

            if (
                damagedProductQuantity > saleReturn.returnQuantity
            ) {
                throw new Error("DAMAGED_QUANTITY_EXCEEDS_RETURN");
            }

            const goodProducts =
                saleReturn.returnQuantity - damagedProductQuantity;

            // Update return record
            const updatedSaleReturn = await tx.saleReturn.update({
                where: { id: saleReturnId },
                data: {
                    damagedProductQuantity,
                    damagedProductStatus: "RECEIVED"
                }
            });

            // Add only good products to sellable inventory
            if (goodProducts > 0) {
                await tx.inventory.update({
                    where: {
                        productId: saleReturn.saleItem.productId
                    },
                    data: {
                        currentStock: {
                            increment: goodProducts
                        }
                    }
                });
            }

            return {
                updatedSaleReturn,
                goodProducts,
                damagedProducts: damagedProductQuantity
            };
        });

        return res.status(200).json({
            success: true,
            message: "Returned products received successfully",
            result
        });

    } catch (err) {
        if (err.message === "SALE_RETURN_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Sale return not found"
            });
        }

        if (err.message === "RETURN_ALREADY_RECEIVED") {
            return res.status(400).json({
                success: false,
                message: "This return has already been received"
            });
        }

        if (err.message === "DAMAGED_QUANTITY_EXCEEDS_RETURN") {
            return res.status(400).json({
                success: false,
                message: "Damaged quantity cannot exceed returned quantity"
            });
        }

        console.error("Error receiving returned products:", err);

        return res.status(500).json({
            success: false,
            message: "Unable to receive returned products"
        });
    }
};

const makeRefundToCustomer = async (req, res) => {
    try {

    }
    catch (err) {
        return res.status(500).json({
            success: false,
            message: "Unable to make refunds for returned products!!", err
        })
    }
}

module.exports = { getSaleByInvoice, createSaleReturn, receiveReturnedProduct, makeRefundToCustomer };
