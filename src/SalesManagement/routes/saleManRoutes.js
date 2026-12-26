const express = require("express");
const router = express.Router();
const authMiddleware = require("../../middleware/auth-middleware");
const { createSell, createSaleItem, getAllSells, updateSaleItem, deleteSaleItem, fetchAnySaleItem } = require("../controller/saleManController");

router.post("/sell/create", authMiddleware, createSell);

router.get("/sell/get", authMiddleware, getAllSells);

router.post("/sell/saleItem/create/:saleId", authMiddleware, createSaleItem);

router.put("/sell/saleItem/update/:saleItemId", authMiddleware, updateSaleItem);

router.delete("/sell/saleItem/delete/:saleItemId", authMiddleware, deleteSaleItem);

router.get("/sell/saleItem/fetch/:saleItemId", authMiddleware, fetchAnySaleItem);


module.exports = router;
