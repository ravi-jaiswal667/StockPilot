const express = require("express");
const router = express.Router();
const { updateReorderLevel, getAllLowStockProducts, getIndividualStockStatus } = require("../controllers/LowStockController");
const authMiddleware = require("../../middleware/auth-middleware");

router.patch("/lowStock/update/:productId", authMiddleware, updateReorderLevel);

router.get("/lowStock/get", authMiddleware, getAllLowStockProducts);

router.get("/lowStock/get/:productId", authMiddleware, getIndividualStockStatus);

module.exports = router;


