-- CreateEnum
CREATE TYPE "OverrideType" AS ENUM ('RESCHEDULE', 'SKIP', 'CUSTOM');

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "is_override" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "original_scheduled_date" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "task_overrides" (
    "id" TEXT NOT NULL,
    "recurring_task_series_id" TEXT NOT NULL,
    "original_date" TIMESTAMP(3) NOT NULL,
    "override_date" TIMESTAMP(3),
    "override_title" TEXT,
    "overrideType" "OverrideType" NOT NULL DEFAULT 'RESCHEDULE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "task_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "task_overrides_recurring_task_series_id_idx" ON "task_overrides"("recurring_task_series_id");

-- CreateIndex
CREATE INDEX "task_overrides_original_date_idx" ON "task_overrides"("original_date");

-- CreateIndex
CREATE INDEX "task_overrides_override_date_idx" ON "task_overrides"("override_date");

-- CreateIndex
CREATE INDEX "task_overrides_overrideType_idx" ON "task_overrides"("overrideType");

-- CreateIndex
CREATE UNIQUE INDEX "task_overrides_recurring_task_series_id_original_date_key" ON "task_overrides"("recurring_task_series_id", "original_date");

-- CreateIndex
CREATE INDEX "tasks_original_scheduled_date_idx" ON "tasks"("original_scheduled_date");

-- CreateIndex
CREATE INDEX "tasks_is_override_idx" ON "tasks"("is_override");

-- AddForeignKey
ALTER TABLE "task_overrides" ADD CONSTRAINT "task_overrides_recurring_task_series_id_fkey" FOREIGN KEY ("recurring_task_series_id") REFERENCES "recurring_task_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;
