/*
  Warnings:

  - The values [NONE,WEEKLY,MONTHLY,YEARLY] on the enum `RepeatType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "RepeatType_new" AS ENUM ('NO_REPEAT', 'DAILY', 'WEEKLY_FRIDAYS', 'WEEKDAYS', 'CUSTOM');
ALTER TABLE "tasks" ALTER COLUMN "repeat" DROP DEFAULT;
ALTER TABLE "tasks" ALTER COLUMN "repeat" TYPE "RepeatType_new" USING ("repeat"::text::"RepeatType_new");
ALTER TYPE "RepeatType" RENAME TO "RepeatType_old";
ALTER TYPE "RepeatType_new" RENAME TO "RepeatType";
DROP TYPE "RepeatType_old";
ALTER TABLE "tasks" ALTER COLUMN "repeat" SET DEFAULT 'NO_REPEAT';
COMMIT;

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "customRepeatDays" TEXT[],
ADD COLUMN     "customRepeatInterval" INTEGER NOT NULL DEFAULT 1,
ALTER COLUMN "repeat" SET DEFAULT 'NO_REPEAT';
