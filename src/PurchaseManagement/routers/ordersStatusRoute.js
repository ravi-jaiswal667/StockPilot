const express = require("express");
const authMiddleware = require("../../middleware/auth-middleware");
const adminMiddleware = require("../../middleware/adminMiddleware");
const { confirmOrder, purchaseAndInventoryTransactions } = require("../controller/ordersStatusController");
const router = express.Router();

router.patch("/order/confirm/:id", authMiddleware, adminMiddleware, confirmOrder);

router.post("/order/completePurchase/:id", authMiddleware, adminMiddleware, purchaseAndInventoryTransactions);



module.exports = router;
