const express = require("express");
const router = express.Router();
const { confirmSaleStatus, handleOrderDelivery } = require("../controller/saleStatusController");
const authMiddleware = require("../../middleware/auth-middleware");

router.post("/sale/status/confirm/:saleId", authMiddleware, confirmSaleStatus);

router.post("/sale/status/deliver/:saleId", authMiddleware, handleOrderDelivery);

module.exports = router;
