/*
  Warnings:

  - Added the required column `warrantyPaidUnpaid` to the `ServiceRequest` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "warrantyPaidUnpaidType" AS ENUM ('WARRANTY', 'PAID');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "warrantyDurationMonths" INTEGER NOT NULL DEFAULT 12;

-- AlterTable
ALTER TABLE "ServiceRequest" ADD COLUMN     "deliveredAt" TIMESTAMP(3),
ADD COLUMN     "diagnosis" TEXT,
ADD COLUMN     "repairCompletedAt" TIMESTAMP(3),
ADD COLUMN     "repairDescription" TEXT,
ADD COLUMN     "repairStartedAt" TIMESTAMP(3),
ADD COLUMN     "warrantyPaidUnpaid" "warrantyPaidUnpaidType" NOT NULL;
