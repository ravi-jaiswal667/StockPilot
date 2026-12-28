const prisma = require("../../config/prisma");

const getSaleByInvoice = async (req, res) => {
    try {
        const invoiceNumber = req.params.invoice;// invoiceNumber & return products detail will be provided by customer through request
        const sale = await prisma.sale.findUnique({
            where: { invoiceNumber: invoiceNumber },
            include: { saleItems: true }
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
        if (!Number.isInteger(saleItemId) || saleItemId <= 0 ||
            !Number.isInteger(returnQuantity) || returnQuantity <= 0) {
            return res.status(400).json({
                success: false,
                message: `Invalid saleItemId ${saleItemId} or returnQuantity ${returnQuantity}!!`
            })
        }
        const newSaleReturn = await prisma.$transaction(async (tx) => {
            const saleItem = await tx.saleItem.findUnique({
                where: { id: Number(saleItemId) },
                include: {
                    sale: true,
                    saleReturns: true
                }
            });
            if (!saleItem) {
                throw new Error("SALE_ITEM_NOT_FOUND!!");
            }
            const sale = saleItem.sale;
            if (!(sale.saleStatus === "PARTIALLY_DELIVERED" || sale.saleStatus === "DELIVERED")) {
                throw new Error("SALE_STATUS_IS_NOT_RETURNABLE");
            }
            const alreadyReturned = saleItem.saleReturns.reduce((total, item) => total + item.returnQuantity, 0);
            const remainingQuantity = saleItem.deliveredQuantity - alreadyReturned;
            if (returnQuantity <= 0 || returnQuantity > remainingQuantity) {
                throw new Error("INVALID_RETURN_QUANTITY");
            }
            const newReturn = tx.saleReturn.create({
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
            return newReturn;
        });
        return res.status(201).json({
            success: true,
            saleReturn: newSaleReturn
        });
    } catch (err) {
        console.error("Error creating sale return:", err);
        return res.status(500).json({
            success: false,
            message: "Unable to create sale return"
        });
    }
};

const deleteSaleReturn = async (req, res) => {
    try {
        const saleReturnId = Number(req.params.saleReturnId);
        const deletedReturn = await prisma.saleReturn.delete({
            where: { id: saleReturnId }
        });
        if (!deleteSaleReturn) {
            return res.status(401).json({
                success: false,
                message: "No sale return found for delete!!"
            })
        }
        return res.status(201).json({
            success: true,
            message: deletedReturn
        })
    }
    catch (err) {
        console.error("Error deleting sale return:", err);
        return res.status(500).json({
            success: false,
            message: "Unable to delete sale return!!"
        });
    }
}

const receiveReturnedProduct = async (req, res) => {
    try {
        const saleReturnId = Number(req.params.saleReturnId);
        const damagedProductQuantity = Number(req.body.damagedProductQuantity);

        if (!Number.isInteger(damagedProductQuantity) || damagedProductQuantity < 0) {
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

            if (damagedProductQuantity > saleReturn.returnQuantity) {
                throw new Error("DAMAGED_QUANTITY_EXCEEDS_RETURN");
            }

            const goodProducts = saleReturn.returnQuantity - damagedProductQuantity;

            // Update return record
            const updatedSaleReturn = await tx.saleReturn.update({
                where: { id: saleReturnId },
                data: {
                    damagedProductQuantity,
                    damagedProductStatus: "RECEIVED",
                    refundStatus: "PENDING"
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
        const saleReturnId = Number(req.params.saleReturnId);
        const { method, paymentMethod } = req.body;
        if (!["STORE_CREDIT", "DIRECT_REFUND"].includes(method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid refund method"
            });
        }
        const result = await prisma.$transaction(async (tx) => {
            const saleReturn = await tx.saleReturn.findUnique({
                where: { id: saleReturnId },
                include: { saleItem: true, sale: true }
            });
            if (!saleReturn) {
                throw new Error("saleReturn not found!!");
            }
            if (saleReturn.damagedProductStatus !== "RECEIVED") {
                throw new Error("Receive and inspect returned products first");
            }
            if (saleReturn.refundStatus !== "PENDING") {
                throw new Error("Refund is already processed to the cutomer!!");
            }
            if (saleReturn.refundAmount.lessThanOrEqualTo(0)) {
                throw new Error("No refundable amount available");
            }

            if (method === "STORE_CREDIT") {
                const newCustomerCredit = tx.customerCreditTransaction.create({
                    data: {
                        customerId: Number(saleReturn.sale.customerId),
                        saleId: Number(saleReturn.sale.id),
                        saleItemId: Number(saleReturn.saleItem.id),
                        saleReturnId: Number(saleReturn.id),
                        customerCreditAmount: saleReturn.refundAmount,
                        type: "CREDIT",
                        description: `Store credit for return #${saleReturn.id}`
                    }
                });
                await tx.saleReturn.update({
                    where: { id: saleReturn.id },
                    data: { refundStatus: "STORE_CREDIT" }
                });
                return { method, newCustomerCredit };
            }

            if (!paymentMethod) {
                throw new Error("No paymentMethod for DIRECT_REFUND!!")
            }
            const refund = await tx.payment.create({
                data: {
                    saleId: saleReturn.saleId,
                    amount: saleReturn.refundAmount,
                    payment: "REFUND",
                    paymentMethod
                }
            });

            await tx.saleReturn.update({
                where: { id: saleReturn.id },
                data: { refundStatus: "COMPLETED" }
            });

            return { method, refund };
        });
        return res.status(201).json({
            success: true,
            message: "Customer refund processed successfully",
            result
        });

    } catch (err) {
        return res.status(400).json({
            success: false,
            message: err.message
        });
    }
};
const returnHistoryOfASale = async (req, res) => {
    try {
        const saleId = Number(req.params.saleId);
        const saleReturns = await prisma.sale.findUnique({
            where: { id: saleId },
            include: { saleReturns: true }
        });
        if (!saleReturns) {
            return res.status(401).json({
                success: false,
                message: `No saleReturn exist!!`
            })
        }
        return res.status(201).json({
            success: true,
            saleReturns: saleReturns
        })
    }
    catch (err) {
        return res.status(500).json({
            success: false,
            message: "Unable to get returnHistory Of a Sale!!", err
        })
    }
}

module.exports = {
    getSaleByInvoice, createSaleReturn, deleteSaleReturn,
    receiveReturnedProduct, makeRefundToCustomer, returnHistoryOfASale
};
