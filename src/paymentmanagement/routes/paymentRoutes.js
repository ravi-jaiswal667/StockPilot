const express = require("express");
const router = express.Router();
const { createPayment, getPaymentHistory, getAllPayments, paymentSummary } = require("../controller/paymentController");
const authMiddleware = require("../../middleware/auth-middleware");

router.post('/payment/:saleId', authMiddleware, createPayment);

router.get("/payment/:saleId", authMiddleware, getPaymentHistory);

router.get("/payments", authMiddleware, getAllPayments);

router.get("/payment/summary/:saleId", authMiddleware, paymentSummary);


module.exports = router;