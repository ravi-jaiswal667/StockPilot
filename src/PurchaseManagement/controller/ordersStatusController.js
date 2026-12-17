const prisma = require("../../config/prisma");

//1. Confirm the Order At first
const confirmOrder = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { status } = req.body;
        const purchaseOrder = await prisma.purchase.update({
            where: { id },
            data: { status }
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
    const purchaseId = Number(req.params.id);
    const { items } = req.body;
    // Fetch All the purchaseItems reletaed to that purchase with unique id "purchaseId"
    const result = await prisma.$transaction(async (tx) => {
        const receivePurchaseItems = await tx.purchase.findUnique({
            where: { id: purchaseId },
            include: { purchaseItems: true }
        });
        if (!receivePurchaseItems) {
            throw error(`No purchaseItems in this purchase that has id as ${purchaseId}!!`);
        }
        if (!items) {
            throw error(`No Item delievered on the Shop in this purchase that has id as ${purchaseId}!!`);
        }
        // console.log("receivePurchaseItems.purchaseItems", receivePurchaseItems.purchaseItems);

        // Compare with them with the purchaseItems counted and submitted on the frontend by the shop staff
        let flag = false;
        for (const item of receivePurchaseItems.purchaseItems) {
            const id = item.id;
            let updateReceivedQuantity;
            let notReceived = true;
            for (const shopItem of items) {
                if (shopItem.purchaseItemId === id) {
                    // calculate the receivedProduct till now
                    const receivedProductsTillnow = shopItem.receivedNow + item.receivedQuantity;
                    if (receivedProductsTillnow < item.quantity) flag = true;
                    // Update in purchaseItem Actual model as well
                    updateReceivedQuantity = await tx.purchaseItem.update({
                        where: { id: id },
                        data: { receivedQuantity: receivedProductsTillnow }
                    })
                    notReceived = false;
                    break;
                }
            }
            if (notReceived) flag = true;
        }
        // If any purchaseItem left of with less quantity than ordered -> status:"partial" else status->"received"
        if (flag) {
            const changePurchaseStatus = await tx.purchase.update({
                where: { id: purchaseId },
                data: { status: PARTIALLY_RECEIVED }
            })
        }
        else if (flag === false) {
            const changePurchaseStatus = await prisma.purchase.update({
                where: { id: purchaseId },
                data: { status: RECEIVED }
            })
        }

        // Now create the Inventory Transaction records 
        for (const item of receivePurchaseItems.purchaseItems) {
            const id = item.id;
            for (const shopItem of items) {
                if (shopItem.purchaseItemId === id) {
                    // Now create the inventory Transaction for that purchaseItem
                    const inventoryTransaction = await tx.inventoryTransaction.create({
                        data: {
                            productId: item.productId,
                            type: IN,
                            quantityChange: shopItem.receivedNow,
                            reference: PURCHASE,
                            referenceId: purchaseId
                        }
                    })
                    const inventoryUpdate = await tx.inventory.update({

                        data: {
                            productId: item.productId,
                            currentStock: inventory.currentStock + items.receivedNow
                        }
                    })
                }
            }
        }
    });
}

module.exports = { confirmOrder, purchaseAndInventoryTransactions };
