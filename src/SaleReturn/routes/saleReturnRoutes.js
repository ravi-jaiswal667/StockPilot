const express = require("express");
const router = express.Router();

const { getSaleByInvoice, createSaleReturn, deleteSaleReturn,
    receiveReturnedProduct, makeRefundToCustomer, returnHistoryOfASale } = require("../controller/salesReturnController");
const authMiddleware = require("../../middleware/auth-middleware");

router.get("/sale/:invoice", authMiddleware, getSaleByInvoice);

router.post("/sale/createReturn", authMiddleware, createSaleReturn);

router.delete("/sale/:saleReturnId", authMiddleware, deleteSaleReturn);

router.post("/sale/receive/:saleReturnId", authMiddleware, receiveReturnedProduct);

router.post("/sale/refund/:saleReturnId", authMiddleware, makeRefundToCustomer);

router.get("/sale/history/:saleId", authMiddleware, returnHistoryOfASale);

module.exports = router;
