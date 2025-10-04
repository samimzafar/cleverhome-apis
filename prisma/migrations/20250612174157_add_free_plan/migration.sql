/*
  Warnings:

  - You are about to drop the column `customerId` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `plan_expires_at` on the `users` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "users" DROP COLUMN "customerId",
DROP COLUMN "plan_expires_at",
ADD COLUMN     "plan_type" TEXT,
ALTER COLUMN "current_plan" DROP NOT NULL,
ALTER COLUMN "current_plan" DROP DEFAULT;
