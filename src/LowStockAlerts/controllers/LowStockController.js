const prisma = require("../../config/prisma");

const updateReorderLevel = async (req, res) => {
    try {
        const { productId } = Number(req.params.productId);
        const { reorderLevel } = req.body;
        const inventory = await prisma.inventory.findUnique({
            where: { productId: productId }
        });
        if (!inventory) {
            return res.status(400).json({
                success: false,
                message: `No inventory found for product with id -> ${productId}`
            })
        }
        const updatedInventory = await prisma.inventory.update({
            where: { productId },
            data: {
                reorderLevel
            }
        });
        return res.status(201).json({
            success: true,
            data: updatedInventory
        })
    }
    catch (err) {
        console.error("Error while updating Product Reorder Level", err);
        return res.status(500).json({
            success: false,
            message: "Error while updating Product Reorder Level", err
        })
    }
}

const getAllLowStockProducts = async (req, res) => {
    try {
        const { reorderLevel } = req.body;
        const inventoryDetails = await prisma.inventory.findMany();
        const lowStockProducts = inventoryDetails.map(inventory => inventory.reorderLevel <= reorderLevel);

        return res.status(201).json({
            success: true,
            data: lowStockProducts
        })
    }
    catch (err) {
        console.error("Error while get All Low Stock Products", err);
        return res.status(500).json({
            success: false,
            message: "Error while get All Low Stock Products", err
        })
    }
}

const getIndividualStockStatus = async (req, res) => {
    try {
        const { productId } = Number(req.params.productId);
        const { reorderLevel } = req.body;
        if (!productId) {
            return res.status(400).json({
                success: false,
                message: `Product Id not available on shop ${productId}`
            });
        }
        const reorderTheProduct = false;
        const inventory = await prisma.inventory.findUnique({
            where: { productId: productId }
        });
        if (!inventory) {
            return res.status(400).json({
                success: false,
                message: `No inventory found for product with id -> ${productId}`
            });
        }
        if (inventory.currentStock <= reorderLevel) {
            reorderTheProduct = true;
        }
        return res.status(200).json({
            success: true,
            message: `Is product need to reorder -> ${reorderTheProduct}`
        })
    }
    catch (err) {
        console.error("Error while get Individual StockStatus", err);
        return res.status(500).json({
            success: false,
            message: "Error while get Individual StockStatus", err
        })
    }
}

module.exports = { updateReorderLevel, getAllLowStockProducts, getIndividualStockStatus };
