const express = require("express");
const router = express.Router();
const { EstablishSupplier, fetchSupplier, generatePurchase,
    assignCategory, assignBrand, createPurchaseItem,
    createNewProduct, fetchPurchaseAndSupplier, updatePurchaseItem, removePurchaseItem } = require("../controller/purchaseManController");
const authMiddleware = require("../../middleware/auth-middleware");
const adminMiddleware = require("../../middleware/adminMiddleware");

router.post("/supplier/create", authMiddleware, adminMiddleware, EstablishSupplier);

router.get("/supplier/fetch/:id", authMiddleware, adminMiddleware, fetchSupplier);

router.get("/purchaseAndSupplier/fetch/:id", authMiddleware, adminMiddleware, fetchPurchaseAndSupplier);

router.post("/purchase/generate", authMiddleware, generatePurchase);

router.post("/create/product", authMiddleware, adminMiddleware, createNewProduct);

router.post("/create/category", authMiddleware, adminMiddleware, assignCategory);

router.post("/create/brand", authMiddleware, adminMiddleware, assignBrand);

router.post("/create/purchaseItem/:purchaseId", authMiddleware, adminMiddleware, createPurchaseItem);

router.patch("/purchase/:purchaseItemId/items/:productId", authMiddleware, adminMiddleware, updatePurchaseItem);

router.delete("/purchase/:purchaseItemId/items/:productId", authMiddleware, adminMiddleware, removePurchaseItem);


module.exports = router;
