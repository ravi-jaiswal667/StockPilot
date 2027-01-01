const prisma = require("../../config/prisma");

const EstablishSupplier = async (req, res) => {
    try {
        const { name, contact, address } = req.body;
        const createSupplier = await prisma.Supplier.create({
            data: { name, contact, address }
        });
        res.status(201).json({
            success: true,
            createSupplier,
            message: "Supplier created successFully!!"
        })
    } catch (err) {
        console.log("Error in supplier creation", err);
        res.status(200).json({
            success: false,
            message: `Error in supplier creation, ${err}`
        })
    }
}

const fetchSupplier = async (req, res) => {
    try {
        const fetchSupplier = await prisma.Supplier.findUnique({
            where: { id: Number(req.params.id) }
        });
        res.status(201).json({
            success: true,
            fetchSupplier,
            message: "Supplier fetched successFully!!"
        })
    } catch (err) {
        console.log("Error in fetch supplier", err);
        res.status(200).json({
            success: false,
            message: `Error in fetch supplier, ${err}`
        })
    }
}

const fetchPurchaseAndSupplier = async (req, res) => {
    try {
        const PurchaseAndSupplier = await prisma.purchase.findUnique({
            where: {
                id: Number(req.params.id),

            },
            include: { supplier: true }
        });
        res.status(201).json({
            success: true,
            PurchaseAndSupplier,
            message: "PurchaseAndSupplier fetched successFully!!"
        })
    } catch (err) {
        console.log("Error in fetch PurchaseAndSupplier", err);
        res.status(200).json({
            success: false,
            message: `Error in fetch PurchaseAndSupplier, ${err}`
        })
    }
}

const generatePurchase = async (req, res) => {
    try {
        const { supplierId, Invoice } = req.body;
        const purchase = await prisma.purchase.create({
            data: {
                supplierId, Invoice
            }
        });
        return res.status(201).json({
            success: true,
            purchase
        })
    } catch (err) {
        console.log("Error in generatePurchase", err);
        res.status(200).json({
            success: false,
            message: `Error in generatePurchase, ${err}`
        })
    }
}

const assignCategory = async (req, res) => {
    try {
        const { name } = req.body;
        const category = await prisma.category.create({
            data: { name }
        });
        return res.status(201).json({
            success: true,
            category
        })
    }
    catch (err) {
        console.log("Error in assignCategory", err);
        res.status(200).json({
            success: false,
            message: `Error in assignCategory, ${err}`
        })
    }
}

const assignBrand = async (req, res) => {
    try {
        const { name } = req.body;
        const brand = await prisma.brand.create({
            data: { name }
        });
        return res.status(201).json({
            success: true,
            brand
        })
    }
    catch (err) {
        console.log("Error in assignBrand", err);
        res.status(200).json({
            success: false,
            message: `Error in assignBrand, ${err}`
        })
    }
}

const createNewProduct = async (req, res) => {
    try {
        const { name, SKU, brandId, categoryId } = req.body;
        const product = await prisma.product.create({
            data: { name, SKU, brandId, categoryId }
        });
        return res.status(201).json({
            success: true,
            product: product
        })
    }
    catch (err) {
        console.log("Error in createNewProduct", err);
        res.status(200).json({
            success: false,
            message: `Error in createNewProduct, ${err}`
        })
    }
}

const createPurchaseItem = async (req, res) => {
    try {
        const purchaseId = Number(req.params.purchaseId);
        const { productId, quantity, unitcost } = req.body;
        if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity <= 0 ||
            unitcost === undefined || Number(unitcost) < 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid purchase item details"
            });
        }
        const product = await prisma.product.findUnique({
            where: { id: productId }
        })
        if (!product) {
            return res.status(400).json({
                success: false,
                message: `Product with productId ${productId} is not available on the shop!!`
            })
        }
        const purchase = await prisma.purchase.findUnique({
            where: { id: purchaseId }
        });

        if (!purchase) {
            throw new Error("Purchase not found");
        }

        if (purchase.status !== "DRAFT") {
            throw new Error("Purchase items can only be added to DRAFT purchases");
        }
        const purchaseItem = await prisma.purchaseItem.create({
            data: { purchaseId, productId, quantity, unitcost }
        });
        res.status(201).json({
            success: true,
            purchaseItem: purchaseItem
        })
    }
    catch (err) {
        console.log("Error in createPurchaseItem", err);
        res.status(200).json({
            success: false,
            message: `Error in createPurchaseItem, ${err}`
        })
    }
}

const updatePurchaseItem = async (req, res) => {
    try {
        const { purchaseItemId, productId } = req.params;
        const { quantity, unitcost } = req.body;
        const updatePurchaseItem = await prisma.purchaseItem.update({
            where: {
                id: Number(purchaseItemId),
                productId: Number(productId)
            },
            data: { quantity, unitcost }
        });
        console.log("purchaseItemId", purchaseItemId, "productId", productId);
        res.status(201).json({
            success: true,
            updatePurchaseItem: updatePurchaseItem
        })
    }
    catch (err) {
        console.log("Error in updatePurchaseItem", err);
        res.status(200).json({
            success: false,
            message: `Error in updatePurchaseItem, ${err}`
        })
    }
}

const removePurchaseItem = async (req, res) => {
    try {
        const { purchaseItemId, productId } = req.body;
        const removePurchaseItem = await prisma.purchaseItem.delete({
            where: {
                id: Number(purchaseItemId),
                productId: Number(productId)
            }
        });
        res.status(201).json({
            success: true,
            removePurchaseItem: removePurchaseItem
        })
    }
    catch (err) {
        console.log("Error in removePurchaseItem", err);
        res.status(200).json({
            success: false,
            message: `Error in removePurchaseItem, ${err}`
        })
    }
}


module.exports = {
    EstablishSupplier, generatePurchase, createNewProduct,
    assignCategory, assignBrand, createPurchaseItem, fetchSupplier,
    fetchPurchaseAndSupplier, updatePurchaseItem, updatePurchaseItem,
    removePurchaseItem
};
