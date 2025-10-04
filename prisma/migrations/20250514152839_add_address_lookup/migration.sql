/*
  Warnings:

  - The values [WEEKLY_FRIDAYS] on the enum `RepeatType` will be removed. If these variants are still used in the database, this will fail.
  - A unique constraint covering the columns `[deviceToken]` on the table `users` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "RepeatType_new" AS ENUM ('NO_REPEAT', 'DAILY', 'WEEKLY', 'WEEKDAYS', 'CUSTOM');
ALTER TABLE "tasks" ALTER COLUMN "repeat" DROP DEFAULT;
ALTER TABLE "tasks" ALTER COLUMN "repeat" TYPE "RepeatType_new" USING ("repeat"::text::"RepeatType_new");
ALTER TYPE "RepeatType" RENAME TO "RepeatType_old";
ALTER TYPE "RepeatType_new" RENAME TO "RepeatType";
DROP TYPE "RepeatType_old";
ALTER TABLE "tasks" ALTER COLUMN "repeat" SET DEFAULT 'NO_REPEAT';
COMMIT;

-- AlterTable
ALTER TABLE "addresses" ADD COLUMN     "address_lookup" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "deviceType" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_deviceToken_key" ON "users"("deviceToken");
