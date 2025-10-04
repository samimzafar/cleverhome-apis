/*
  Warnings:

  - You are about to drop the column `addressId` on the `tasks` table. All the data in the column will be lost.
  - You are about to drop the column `subSystemId` on the `tasks` table. All the data in the column will be lost.
  - You are about to drop the column `systemId` on the `tasks` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "tasks" DROP CONSTRAINT "tasks_addressId_fkey";

-- DropForeignKey
ALTER TABLE "tasks" DROP CONSTRAINT "tasks_subSystemId_fkey";

-- DropForeignKey
ALTER TABLE "tasks" DROP CONSTRAINT "tasks_systemId_fkey";

-- AlterTable
ALTER TABLE "tasks" DROP COLUMN "addressId",
DROP COLUMN "subSystemId",
DROP COLUMN "systemId",
ADD COLUMN     "userSelectedSystemId" TEXT;

-- CreateTable
CREATE TABLE "user_selected_systems" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "systemId" TEXT NOT NULL,
    "addressId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_selected_systems_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_selected_subsystems" (
    "id" TEXT NOT NULL,
    "userSelectedSystemId" TEXT NOT NULL,
    "subSystemId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_selected_subsystems_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_selected_systems_userId_systemId_addressId_key" ON "user_selected_systems"("userId", "systemId", "addressId");

-- CreateIndex
CREATE UNIQUE INDEX "user_selected_subsystems_userSelectedSystemId_subSystemId_key" ON "user_selected_subsystems"("userSelectedSystemId", "subSystemId");

-- AddForeignKey
ALTER TABLE "user_selected_systems" ADD CONSTRAINT "user_selected_systems_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_selected_systems" ADD CONSTRAINT "user_selected_systems_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "systems"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_selected_systems" ADD CONSTRAINT "user_selected_systems_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "addresses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_selected_subsystems" ADD CONSTRAINT "user_selected_subsystems_userSelectedSystemId_fkey" FOREIGN KEY ("userSelectedSystemId") REFERENCES "user_selected_systems"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_selected_subsystems" ADD CONSTRAINT "user_selected_subsystems_subSystemId_fkey" FOREIGN KEY ("subSystemId") REFERENCES "sub_systems"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_userSelectedSystemId_fkey" FOREIGN KEY ("userSelectedSystemId") REFERENCES "user_selected_systems"("id") ON DELETE SET NULL ON UPDATE CASCADE;
