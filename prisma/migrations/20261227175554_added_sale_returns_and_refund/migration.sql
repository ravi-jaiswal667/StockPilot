-- CreateEnum
CREATE TYPE "damagedProductStatusType" AS ENUM ('PICKED', 'RECEIVED');

-- CreateEnum
CREATE TYPE "refundStatusType" AS ENUM ('NOT_REQUIRED', 'PENDING', 'COMPLETED', 'STORE_CREDIT');

-- CreateEnum
CREATE TYPE "customerCreditAmountType" AS ENUM ('CREDIT', 'DEBIT');

-- CreateTable
CREATE TABLE "SaleReturn" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "saleItemId" INTEGER NOT NULL,
    "returnQuantity" INTEGER NOT NULL,
    "damagedProductQuantity" INTEGER NOT NULL DEFAULT 0,
    "damagedProductStatus" "damagedProductStatusType" NOT NULL DEFAULT 'PICKED',
    "refundAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "refundStatus" "refundStatusType" NOT NULL DEFAULT 'NOT_REQUIRED',
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SaleReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerCreditTransaction" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "saleId" INTEGER,
    "saleItemId" INTEGER,
    "customerCreditAmount" DECIMAL(10,2) NOT NULL,
    "type" "customerCreditAmountType" NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerCreditTransaction_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "SaleReturn" ADD CONSTRAINT "SaleReturn_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleReturn" ADD CONSTRAINT "SaleReturn_saleItemId_fkey" FOREIGN KEY ("saleItemId") REFERENCES "SaleItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerCreditTransaction" ADD CONSTRAINT "CustomerCreditTransaction_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
