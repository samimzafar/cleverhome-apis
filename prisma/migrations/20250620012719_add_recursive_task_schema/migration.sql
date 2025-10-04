/*
  Warnings:

  - The values [IN_PROGRESS,CANCELLED] on the enum `TaskStatus` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `parentTaskId` on the `shopping_list_items` table. All the data in the column will be lost.
  - You are about to drop the column `customRepeatDays` on the `tasks` table. All the data in the column will be lost.
  - You are about to drop the column `customRepeatInterval` on the `tasks` table. All the data in the column will be lost.
  - You are about to drop the column `parentTaskId` on the `tasks` table. All the data in the column will be lost.
  - You are about to drop the column `repeat` on the `tasks` table. All the data in the column will be lost.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "TaskStatus_new" AS ENUM ('PENDING', 'COMPLETED', 'OVERDUE');
ALTER TABLE "tasks" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "tasks" ALTER COLUMN "status" TYPE "TaskStatus_new" USING ("status"::text::"TaskStatus_new");
ALTER TYPE "TaskStatus" RENAME TO "TaskStatus_old";
ALTER TYPE "TaskStatus_new" RENAME TO "TaskStatus";
DROP TYPE "TaskStatus_old";
ALTER TABLE "tasks" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

-- DropIndex
DROP INDEX "shopping_list_items_parentTaskId_idx";

-- AlterTable
ALTER TABLE "shopping_list_items" DROP COLUMN "parentTaskId",
ADD COLUMN     "recurring_task_series_id" TEXT,
ADD COLUMN     "task_id" TEXT;

-- AlterTable
ALTER TABLE "tasks" DROP COLUMN "customRepeatDays",
DROP COLUMN "customRepeatInterval",
DROP COLUMN "parentTaskId",
DROP COLUMN "repeat",
ADD COLUMN     "recurring_task_series_id" TEXT;

-- DropEnum
DROP TYPE "TaskType";

-- CreateTable
CREATE TABLE "recurring_task_series" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userSelectedSystemId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "repeat" "RepeatType" NOT NULL DEFAULT 'NO_REPEAT',
    "customRepeatDays" TEXT[],
    "customRepeatInterval" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recurring_task_series_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recurring_task_series_userId_idx" ON "recurring_task_series"("userId");

-- CreateIndex
CREATE INDEX "recurring_task_series_is_active_idx" ON "recurring_task_series"("is_active");

-- CreateIndex
CREATE INDEX "recurring_task_series_start_date_idx" ON "recurring_task_series"("start_date");

-- CreateIndex
CREATE INDEX "recurring_task_series_userId_is_active_idx" ON "recurring_task_series"("userId", "is_active");

-- CreateIndex
CREATE INDEX "shopping_list_items_recurring_task_series_id_idx" ON "shopping_list_items"("recurring_task_series_id");

-- CreateIndex
CREATE INDEX "shopping_list_items_task_id_idx" ON "shopping_list_items"("task_id");

-- CreateIndex
CREATE INDEX "shopping_list_items_userId_idx" ON "shopping_list_items"("userId");

-- CreateIndex
CREATE INDEX "tasks_userId_date_idx" ON "tasks"("userId", "date");

-- CreateIndex
CREATE INDEX "tasks_recurring_task_series_id_idx" ON "tasks"("recurring_task_series_id");

-- CreateIndex
CREATE INDEX "tasks_status_idx" ON "tasks"("status");

-- CreateIndex
CREATE INDEX "tasks_date_idx" ON "tasks"("date");

-- CreateIndex
CREATE INDEX "tasks_userId_status_idx" ON "tasks"("userId", "status");

-- AddForeignKey
ALTER TABLE "recurring_task_series" ADD CONSTRAINT "recurring_task_series_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_task_series" ADD CONSTRAINT "recurring_task_series_userSelectedSystemId_fkey" FOREIGN KEY ("userSelectedSystemId") REFERENCES "user_selected_systems"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_recurring_task_series_id_fkey" FOREIGN KEY ("recurring_task_series_id") REFERENCES "recurring_task_series"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopping_list_items" ADD CONSTRAINT "shopping_list_items_recurring_task_series_id_fkey" FOREIGN KEY ("recurring_task_series_id") REFERENCES "recurring_task_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopping_list_items" ADD CONSTRAINT "shopping_list_items_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
