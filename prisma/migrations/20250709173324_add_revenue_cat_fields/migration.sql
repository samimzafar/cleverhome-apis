/*
  Warnings:

  - A unique constraint covering the columns `[revenuecatUserId]` on the table `users` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "users" ADD COLUMN     "isSubscribed" BOOLEAN DEFAULT false,
ADD COLUMN     "productId" TEXT,
ADD COLUMN     "revenuecatUserId" TEXT,
ADD COLUMN     "subscriptionExpiresAt" TIMESTAMP(3),
ADD COLUMN     "subscriptionType" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_revenuecatUserId_key" ON "users"("revenuecatUserId");
