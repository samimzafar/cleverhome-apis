/*
  Warnings:

  - You are about to drop the `user_selected_subsystems` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[userId,systemId,subSystemId,addressId]` on the table `user_selected_systems` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "user_selected_subsystems" DROP CONSTRAINT "user_selected_subsystems_subSystemId_fkey";

-- DropForeignKey
ALTER TABLE "user_selected_subsystems" DROP CONSTRAINT "user_selected_subsystems_userSelectedSystemId_fkey";

-- DropIndex
DROP INDEX "user_selected_systems_userId_systemId_addressId_key";

-- AlterTable
ALTER TABLE "user_selected_systems" ADD COLUMN     "subSystemId" TEXT;

-- DropTable
DROP TABLE "user_selected_subsystems";

-- CreateIndex
CREATE UNIQUE INDEX "user_selected_systems_userId_systemId_subSystemId_addressId_key" ON "user_selected_systems"("userId", "systemId", "subSystemId", "addressId");

-- AddForeignKey
ALTER TABLE "user_selected_systems" ADD CONSTRAINT "user_selected_systems_subSystemId_fkey" FOREIGN KEY ("subSystemId") REFERENCES "sub_systems"("id") ON DELETE SET NULL ON UPDATE CASCADE;
