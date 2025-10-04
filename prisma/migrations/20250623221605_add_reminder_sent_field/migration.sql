/*
  Warnings:

  - You are about to drop the column `day_before_notification_sent` on the `tasks` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "tasks" DROP COLUMN "day_before_notification_sent",
ADD COLUMN     "reminderSent" BOOLEAN NOT NULL DEFAULT false;
