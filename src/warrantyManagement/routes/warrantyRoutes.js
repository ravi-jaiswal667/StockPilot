const express = require("express");
const router = express.Router();
const authMiddleware = require("../../middleware/auth-middleware");
const { checkCustomerWarranty, registerCustomerWarranty, approveRepair,
    startRepair, repairProgress, completeRepair, deliverRepairedProduct } = require("../controllers/warrantyController");

router.post("/warranty/check", authMiddleware, checkCustomerWarranty);

router.post("/warranty/register", authMiddleware, registerCustomerWarranty);

router.post("/warranty/approve/:serviceRequestId", authMiddleware, approveRepair);

router.post("/warranty/start/:serviceRequestId", authMiddleware, startRepair);

router.post("/warranty/repairProgress/:serviceRequestId", authMiddleware, repairProgress);

router.post("/warranty/repaircomplete/:serviceRequestId", authMiddleware, completeRepair);

router.post("/warranty/deliverProduct/:serviceRequestId", authMiddleware, deliverRepairedProduct);

module.exports = router;

