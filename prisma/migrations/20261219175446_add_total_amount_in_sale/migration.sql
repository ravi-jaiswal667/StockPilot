-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "totalAmount" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "SaleItem" ADD COLUMN     "itemCost" DECIMAL(10,2) NOT NULL DEFAULT 0;
