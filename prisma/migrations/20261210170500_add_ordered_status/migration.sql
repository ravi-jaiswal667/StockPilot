-- AlterEnum
ALTER TYPE "statusType" ADD VALUE 'ORDERED';

-- AlterTable
ALTER TABLE "Purchase" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
