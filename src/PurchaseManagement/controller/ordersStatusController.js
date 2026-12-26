const prisma = require("../../config/prisma");

//1. Confirm the Order At first
const confirmOrder = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { status } = req.body;
        const purchaseOrder = await prisma.purchase.update({
            where: { id },
            data: { status: status }
        })
        res.status(201).json({
            success: true,
            purchaseOrderConfirmed: purchaseOrder
        })
    }
    catch (err) {
        console.log("Error in confirmOrder", err);
        res.status(200).json({
            success: false,
            message: `Error in confirmOrder, ${err}`
        })
    }
}

//2. TRANSACTION -> purchase -> count -> InventoryUpdation
const purchaseAndInventoryTransactions = async (req, res) => {
    try {
        const purchaseId = Number(req.params.id);
        const { shopItems } = req.body;
        // Validate request body
        if (!Number.isInteger(purchaseId) || purchaseId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid purchase ID"
            });
        }

        if (!Array.isArray(shopItems) || shopItems.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide received purchase items"
            });
        }
        // Fetch All the purchaseItems reletaed to that purchase with unique id "purchaseId"
        const result = await prisma.$transaction(async (tx) => {
            const receivePurchaseItems = await tx.purchase.findUnique({
                where: { id: purchaseId },
                include: { purchaseItems: true }
            });
            if (!receivePurchaseItems) {
                throw new Error(`We have no purchase Item in this purchase with purchase Id as ${purchaseId}`)
            }
            // 2. Check purchase status
            if (receivePurchaseItems.status !== "ORDERED" && receivePurchaseItems.status !== "PARTIALLY_RECEIVED") {
                throw new Error("Only confirmed or partially received purchases can be received");
            }
            // validate duplicate items
            const receivedItems = shopItems.map(item => Number(item.purchaseItemId));
            if (new Set(receivedItems).size !== receivedItems.length) {
                throw new Error("Duplicate items found in the purchase!!");
            }

            // Compare with them with the purchaseItems counted and submitted on the frontend by the shop staff
            const purchaseItems = receivePurchaseItems.purchaseItems;
            for (const item of shopItems) {
                const id = item.purchaseItemId;
                const purchaseItem = purchaseItems.find(pItem => id === Number(pItem.id));

                if (!purchaseItem) {
                    throw new Error(`ShopItem with id ${id} does not belongs to this purchase!!`);
                }

                const newReceiveQuantity = item.receivedNow + purchaseItem.receivedQuantity;
                if (newReceiveQuantity > purchaseItem.quantity) {
                    throw new Error(`Recieved extra items ${newReceiveQuantity} than ordered ${purchaseItem.quantity}`);
                }

                // Update PurchaseItem
                await tx.purchaseItem.update({
                    where: {
                        id: purchaseItem.id
                    },
                    data: {
                        receivedQuantity: newReceiveQuantity
                    }
                });

                // I can create its inventoryTransaction record
                await tx.inventoryTransaction.create({
                    data: {
                        productId: purchaseItem.productId,
                        type: "IN",
                        quantityChange: item.receivedNow,
                        reference: "PURCHASE",
                        purchaseId: purchaseId
                    }
                })

                // Update the Inventory or create if not exits -> "upsert"
                await tx.inventory.upsert({
                    where: { productId: purchaseItem.productId },
                    create: {
                        productId: purchaseItem.productId,
                        currentStock: item.receivedNow
                    },
                    update: {
                        currentStock: { increment: item.receivedNow }
                    }
                })
            };

            // Fetch updatedItems
            const updatedPurchaseItems = await tx.purchaseItem.findMany({
                where: { purchaseId: purchaseId }
            })
            // change the purchase status
            const allReceived = updatedPurchaseItems.every(item => item.receivedQuantity === item.quantity);

            const anyReceived = updatedPurchaseItems.some(item => item.receivedQuantity > 0);
            let newStatus = "ORDERED";
            if (allReceived) {
                newStatus = "RECEIVED"
            }
            else if (anyReceived) {
                newStatus = "PARTIALLY_RECEIVED"
            }
            const updatedPurchase = tx.purchase.update({
                where: { id: purchaseId },
                data: { status: newStatus },
                include: { purchaseItems: true }
            });
            return updatedPurchase;
        });

        // Transaction completed successfully
        return res.status(200).json({
            success: true,
            message: "Purchase receiving completed successfully",
            data: result
        });

    } catch (err) {
        console.log("Error in purchaseAndInventoryTransactions", err);
        return res.status(400).json({
            success: false,
            message: err.message
        });
    }
};

module.exports = { confirmOrder, purchaseAndInventoryTransactions };
