-- CreateEnum
CREATE TYPE "serviceStatusType" AS ENUM ('REQUESTED', 'APPROVED', 'IN_REPAIR', 'WAITING_FOR_PARTS', 'REPAIRED', 'COMPLETED', 'REJECTED');

-- CreateEnum
CREATE TYPE "warrantyClaimStatusType" AS ENUM ('NOT_CLAIMED', 'PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "ProductSerial" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "customerId" INTEGER,
    "saleItemId" INTEGER,
    "warrantyStart" TIMESTAMP(3),
    "warrantyEnd" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'IN_STOCK',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductSerial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRequest" (
    "id" SERIAL NOT NULL,
    "productSerialNumberId" INTEGER NOT NULL,
    "customerId" INTEGER NOT NULL,
    "createdBy" INTEGER NOT NULL,
    "issueDescription" TEXT NOT NULL,
    "requestDate" TIMESTAMP(3),
    "serviceStatus" "serviceStatusType" NOT NULL,
    "warrantyClaim" "warrantyClaimStatusType" NOT NULL DEFAULT 'NOT_CLAIMED',
    "estimatedCost" DECIMAL(10,2),
    "actualCost" DECIMAL(10,2),

    CONSTRAINT "ServiceRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductSerial_serialNumber_key" ON "ProductSerial"("serialNumber");

-- AddForeignKey
ALTER TABLE "ProductSerial" ADD CONSTRAINT "ProductSerial_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductSerial" ADD CONSTRAINT "ProductSerial_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductSerial" ADD CONSTRAINT "ProductSerial_saleItemId_fkey" FOREIGN KEY ("saleItemId") REFERENCES "SaleItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_productSerialNumberId_fkey" FOREIGN KEY ("productSerialNumberId") REFERENCES "ProductSerial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
