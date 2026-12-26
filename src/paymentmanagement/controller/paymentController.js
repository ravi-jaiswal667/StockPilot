const prisma = require('../../config/prisma');

const createPayment = async (req, res) => {
    try {
        const saleId = Number(req.params.saleId);
        const { amount, paymentMethod, payment } = req.body;

        if (!Number.isInteger(saleId) || saleId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid sale ID"
            });
        }

        if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Payment amount must be greater than zero"
            });
        }

        const newPayment = await prisma.$transaction(async (tx) => {
            const sale = await tx.sale.findUnique({
                where: { id: saleId }
            });

            if (!sale) {
                throw new Error("SALE_NOT_FOUND");
            }

            // Payment can be recorded before or after delivery.
            // But don't accept payments for cancelled sales.
            if (sale.saleStatus === "CANCELLED") {
                throw new Error("CANNOT_PAY_CANCELLED_SALE");
            }

            return await tx.payment.create({
                data: {
                    saleId,
                    amount: Number(amount),
                    paymentMethod,
                    payment
                }
            });
        });

        return res.status(201).json({
            success: true,
            message: "Payment created successfully",
            payment: newPayment
        });

    } catch (err) {
        if (err.message === "SALE_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Sale does not exist"
            });
        }

        if (err.message === "CANNOT_PAY_CANCELLED_SALE") {
            return res.status(400).json({
                success: false,
                message: "Cannot accept payment for a cancelled sale"
            });
        }

        console.error("Error while creating payment:", err);

        return res.status(500).json({
            success: false,
            message: "Error while creating payment"
        });
    }
};

const getPaymentHistory = async (req, res) => {
    try {
        const saleId = Number(req.params.saleId);

        const sale = await prisma.sale.findUnique({
            where: { id: saleId }
        });

        if (!sale) {
            return res.status(404).json({
                success: false,
                message: "Sale does not exist"
            });
        }

        const paymentHistory = await prisma.payment.findMany({
            where: { saleId },
            orderBy: { paymentDate: "desc" }
        });

        return res.status(200).json({
            success: true,
            count: paymentHistory.length,
            payments: paymentHistory
        });

    } catch (err) {
        console.error("Error while getting payment history:", err);

        return res.status(500).json({
            success: false,
            message: "Error while getting payment history"
        });
    }
};

const getAllPayments = async (req, res) => {
    try {
        const allPayments = await prisma.payment.findMany({
            orderBy: { paymentDate: "desc" }
        });

        return res.status(200).json({
            success: true,
            count: allPayments.length,
            payments: allPayments
        });

    } catch (err) {
        console.error("Error while getting all payments:", err);

        return res.status(500).json({
            success: false,
            message: "Error while getting all payments"
        });
    }
};

const paymentSummary = async (req, res) => {
    try {
        const saleId = Number(req.params.saleId);
        const sale = await prisma.sale.findUnique({
            where: { id: saleId },
            include: { payments: true }
        });
        if (!sale) {
            return res.status(201).json({
                success: false,
                message: `The sale with saleId ${saleId} does not exists!!`
            })
        }
        const payments = sale.payments;
        if (payments.length === 0) {
            return res.status(201).json({
                success: false,
                message: `No payments exists in this sale!!`
            })
        }
        const { Prisma } = require("@prisma/client");
        let paidAmount = new Prisma.Decimal(0);
        let refundedAmount = new Prisma.Decimal(0);
        for (const payment of payments) {
            if (payment.payment === "PAYMENT")
                paidAmount = paidAmount.plus(payment.amount);
            else refundedAmount = refundedAmount.plus(payment.amount);
        }
        let paymentStatus = "PENDING";
        const netPaid = paidAmount.minus(refundedAmount);
        if (netPaid.greaterThanOrEqualTo(sale.totalAmount)) paymentStatus = "PAID";
        else if (paidAmount.greaterThan(0)) paymentStatus = "PARTIALLY_PAID";
        const balance = sale.totalAmount.minus(netPaid);

        let financialStatus;

        if (balance.greaterThan(0)) {
            financialStatus = "DUE";
        }
        else if (balance.equals(0)) {
            financialStatus = "SETTLED";
        }
        else {
            financialStatus = "CUSTOMER_CREDIT";
        }
        const customerCredit = balance.isNegative()
            ? balance.abs()
            : new Prisma.Decimal(0);

        const outstandingAmount = balance.greaterThan(0)
            ? balance
            : new Prisma.Decimal(0);
        return res.status(200).json({
            success: true,
            summary: {
                saleId,
                totalAmount: sale.totalAmount.toString(),
                totalPaid: paidAmount.toString(),
                totalRefunded: refundedAmount.toString(),
                netPaid: netPaid.toString(),
                outstandingAmount: outstandingAmount.toString(),
                customerCredit: customerCredit.toString(),
                paymentStatus,
                financialStatus
            }
        });
    }
    catch (err) {
        console.error(`Error while making payment summary!!`, err);
        return res.status(201).json({
            success: false,
            message: `Error while making payment summary ${err}!!`
        })
    }
}

module.exports = { createPayment, getPaymentHistory, getAllPayments, paymentSummary };

