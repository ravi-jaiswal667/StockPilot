/*
  Warnings:

  - A unique constraint covering the columns `[saleReturnId]` on the table `CustomerCreditTransaction` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "CustomerCreditTransaction" ADD COLUMN     "saleReturnId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "CustomerCreditTransaction_saleReturnId_key" ON "CustomerCreditTransaction"("saleReturnId");

-- AddForeignKey
ALTER TABLE "CustomerCreditTransaction" ADD CONSTRAINT "CustomerCreditTransaction_saleReturnId_fkey" FOREIGN KEY ("saleReturnId") REFERENCES "SaleReturn"("id") ON DELETE SET NULL ON UPDATE CASCADE;
