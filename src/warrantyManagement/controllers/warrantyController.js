const { warrantyClaimStatusType } = require("@prisma/client");
const prisma = require("../../config/prisma");

const checkCustomerWarranty = async (req, res) => {
    try {
        const { productSerialNumber, customerId } = req.body;
        if (!productSerialNumber || !customerId) {
            return res.status(400).json({
                success: false,
                message: "Invalid input details!!"
            })
        }
        // find the product to verify the warranty dates
        const productSerial = await prisma.productSerial.findUnique({
            where: { serialNumber: productSerialNumber },
            include: { product: true }
        });
        if (!productSerial) {
            return res.status(400).json({
                success: false,
                message: `No product Serial found for serialNumber ${productSerialNumber}`
            })
        }
        if (productSerial.customerId !== Number(customerId)) {
            return res.status(400).json({
                success: false,
                message: "This product does not belong to this customer"
            });
        }
        if (productSerial.status !== "SOLD") {
            return res.status(400).json({
                success: false,
                message: "Only sold products can claim warranty!!"
            })
        }
        if (productSerial.warrantyStart === null || productSerial.warrantyEnd === null) {
            return res.status(400).json({
                success: false,
                message: "warranty Dates are null!!"
            })
        }
        const currentDate = new Date();
        const isUnderWarranty =
            productSerial.warrantyStart &&
            productSerial.warrantyEnd &&
            currentDate >= productSerial.warrantyStart &&
            currentDate <= productSerial.warrantyEnd;
        if (!isUnderWarranty) {
            return res.status(400).json({
                success: false,
                message: "Warranty is not active. Ask customer for paid repair approval."
            });
        }
        return res.status(200).json({
            success: true,
            warrantyStatus: isUnderWarranty ? "ACTIVE" : "EXPIRED",
            product: productSerial.product.name,
            serialNumber: productSerial.serialNumber,
            warrantyStart: productSerial.warrantyStart,
            warrantyEnd: productSerial.warrantyEnd,
            message: isUnderWarranty
                ? "Product warranty is active"
                : "Product warranty is expired or not yet active"
        });
    }
    catch (err) {
        console.error(`Error while Checking Customer warranty -> ${err}`);
        res.status(500).json({
            success: false,
            message: `Error while Checking Customer warranty -> ${err}`
        })
    }
}

const registerCustomerWarranty = async (req, res) => {
    try {
        const { productSerialNumber, customerId, issueDescription, statusType } = req.body;
        if (!productSerialNumber || !issueDescription) {
            return res.status(400).json({
                success: false,
                message: "Invalid input details!!"
            });
        }
        const productSerial = await prisma.productSerial.findUnique({
            where: { serialNumber: productSerialNumber },
            include: { product: true }
        });
        if (!productSerial) {
            return res.status(400).json({
                success: false,
                message: `No product Serial found for serialNumber ${productSerialNumber}`
            })
        }
        if (productSerial.customerId !== Number(customerId)) {
            return res.status(400).json({
                success: false,
                message: "This product does not belong to this customer"
            });
        }
        if (productSerial.status !== "SOLD") {
            return res.status(400).json({
                success: false,
                message: "Only sold products can claim warranty!!"
            })
        }
        const currentDate = new Date();

        const isUnderWarranty =
            productSerial.warrantyStart &&
            productSerial.warrantyEnd &&
            currentDate >= productSerial.warrantyStart &&
            currentDate <= productSerial.warrantyEnd;

        // Customer wants a warranty claim, but warranty is not active.
        if (!isUnderWarranty) {
            return res.status(400).json({
                success: false,
                message: "Warranty is not active. Ask customer for paid repair approval."
            });
        }
        const warrantyPaidUnpaid = statusType === true ? "WARRANTY" : "PAID";
        const warrantyClaim = statusType === true ? "PENDING" : "NOT_CLAIMED";
        const registerWarranty = await prisma.serviceRequest.create({
            data: {
                productSerialNumberId: productSerial.id,
                customerId: productSerial.customerId,
                createdBy: req.userInfo.id,
                issueDescription,
                serviceStatus: "REQUESTED",
                warrantyClaim: warrantyClaim,
                warrantyPaidUnpaid: warrantyPaidUnpaid
            }
        });
        return res.status(201).json({
            success: true,
            data: registerWarranty
        });
    }
    catch (err) {
        console.error(`Error while registering Customer warranty -> ${err}`);
        res.status(500).json({
            success: false,
            message: `Error while registering Customer warranty -> ${err}`
        })
    }
}

const approveRepair = async (req, res) => {
    try {
        const serviceRequestId = Number(req.params.serviceRequestId);
        const { diagnosis, estimatedCost } = req.body;

        if (!Number.isInteger(serviceRequestId) || serviceRequestId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid Service Request ID"
            });
        }

        if (!diagnosis || !diagnosis.trim()) {
            return res.status(400).json({
                success: false,
                message: "Diagnosis is required"
            });
        }

        if (estimatedCost !== undefined &&
            (!Number.isFinite(Number(estimatedCost)) || Number(estimatedCost) < 0)) {
            return res.status(400).json({
                success: false,
                message: "Invalid estimated repair cost"
            });
        }

        const serviceRequest = await prisma.serviceRequest.findUnique({
            where: { id: serviceRequestId }
        });

        if (!serviceRequest) {
            return res.status(404).json({
                success: false,
                message: "Service request not found"
            });
        }

        if (serviceRequest.serviceStatus !== "REQUESTED") {
            return res.status(400).json({
                success: false,
                message: "Only requested service cases can be approved"
            });
        }

        const updatedRequest = await prisma.serviceRequest.update({
            where: { id: serviceRequestId },
            data: {
                diagnosis,
                ...(estimatedCost !== undefined && {
                    estimatedCost: Number(estimatedCost)
                }),
                serviceStatus: "APPROVED",
                ...(serviceRequest.warrantyClaim === "PENDING" && {
                    warrantyClaim: "APPROVED"
                })
            }
        });
        return res.status(200).json({
            success: true,
            message: "Repair request approved",
            data: updatedRequest
        });

    } catch (err) {
        console.error("Error approving repair:", err);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const startRepair = async (req, res) => {
    try {
        const serviceRequestId = Number(req.params.serviceRequestId);
        if (!Number.isInteger(serviceRequestId) || serviceRequestId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid Service Request ID"
            });
        }
        const serviceRequest = await prisma.serviceRequest.findUnique({
            where: { id: serviceRequestId }
        });

        if (!serviceRequest) {
            return res.status(404).json({
                success: false,
                message: "Service request not found"
            });
        }
        if (serviceRequest.serviceStatus !== "APPROVED") {
            return res.status(400).json({
                success: false,
                message: "Only APPROVED service cases can be Started!!"
            });
        }

        const updatedRequest = await prisma.serviceRequest.update({
            where: { id: serviceRequestId },
            data: {
                serviceStatus: "IN_REPAIR",
                repairStartedAt: new Date()
            }
        });
        return res.status(200).json({
            success: true,
            message: "Repair request started",
            data: updatedRequest
        });
    }
    catch (err) {
        console.error("Error starting repair:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}

const repairProgress = async (req, res) => {
    try {
        const serviceRequestId = Number(req.params.serviceRequestId);
        if (!Number.isInteger(serviceRequestId) || serviceRequestId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid Service Request ID"
            });
        }
        const serviceRequest = await prisma.serviceRequest.findUnique({
            where: { id: serviceRequestId }
        });

        if (!serviceRequest) {
            return res.status(404).json({
                success: false,
                message: "Service request not found"
            });
        }
        if (serviceRequest.serviceStatus !== "IN_REPAIR") {
            return res.status(400).json({
                success: false,
                message: "Only IN_REPAIR service cases can be in Between or wait for parts!!"
            });
        }

        const updatedRequest = await prisma.serviceRequest.update({
            where: { id: serviceRequestId },
            data: {
                serviceStatus: "WAITING_FOR_PARTS",
            }
        });
        return res.status(200).json({
            success: true,
            message: "Repair request IN PROGRESS",
            data: updatedRequest
        });
    }
    catch (err) {
        console.error("Error while repair progress:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}

const completeRepair = async (req, res) => {
    try {
        const serviceRequestId = Number(req.params.serviceRequestId);
        const { repairDescription } = req.body;
        if (!Number.isInteger(serviceRequestId) || serviceRequestId <= 0 || !repairDescription) {
            return res.status(400).json({
                success: false,
                message: "Invalid Service Request ID or repairDescription!!"
            });
        }
        const serviceRequest = await prisma.serviceRequest.findUnique({
            where: { id: serviceRequestId }
        });

        if (!serviceRequest) {
            return res.status(404).json({
                success: false,
                message: "Service request not found"
            });
        }
        if (serviceRequest.serviceStatus !== "WAITING_FOR_PARTS" && serviceRequest.serviceStatus !== "IN_REPAIR") {
            return res.status(400).json({
                success: false,
                message: "Only IN_REPAIR or WAITING_FOR_PARTS service cases can be REPAIRED!!"
            });
        }

        const updatedRequest = await prisma.serviceRequest.update({
            where: { id: serviceRequestId },
            data: {
                serviceStatus: "REPAIRED",
                repairDescription,
                repairCompletedAt: new Date()
            }
        });
        return res.status(200).json({
            success: true,
            message: "Repair request REPAIRED",
            data: updatedRequest
        });
    }
    catch (err) {
        console.error("Error when product repaired:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}


const deliverRepairedProduct = async (req, res) => {
    try {
        const serviceRequestId = Number(req.params.serviceRequestId);
        const { actualCost } = req.body;
        if (!Number.isInteger(serviceRequestId) || serviceRequestId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid Service Request ID!!"
            });
        }
        const serviceRequest = await prisma.serviceRequest.findUnique({
            where: { id: serviceRequestId }
        });

        if (!serviceRequest) {
            return res.status(404).json({
                success: false,
                message: "Service request not found"
            });
        }
        if (serviceRequest.serviceStatus !== "REPAIRED") {
            return res.status(400).json({
                success: false,
                message: "Only REPAIRED service cases can be DELIVERED!!"
            });
        }

        const updatedRequest = await prisma.serviceRequest.update({
            where: { id: serviceRequestId },
            data: {
                serviceStatus: "COMPLETED",
                deliveredAt: new Date(),
                actualCost
            }
        });
        return res.status(200).json({
            success: true,
            message: "Repair request DELIVERED",
            data: updatedRequest
        });
    }
    catch (err) {
        console.error("Error when product repaired:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}


module.exports = {
    checkCustomerWarranty, registerCustomerWarranty, approveRepair,
    startRepair, repairProgress, completeRepair, deliverRepairedProduct
};
