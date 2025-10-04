// services/task-scheduler.service.ts (COMPLETE IMPLEMENTATION)

import { TaskStatus } from "@prisma/client";
// Import RepeatType as a type only to avoid conflicts
import type { RepeatType as PrismaRepeatType } from "@prisma/client";

// Create a custom enum that includes all values
enum RepeatType {
  NO_REPEAT = 'NO_REPEAT',
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  WEEKDAYS = 'WEEKDAYS',
  MONTHLY = 'MONTHLY',
  YEARLY = 'YEARLY',
  CUSTOM = 'CUSTOM'
}
import { prisma } from "../../../../config/Prisma/prisma";
import { OverrideType } from "../../domain/entities/task-override.entity";
import { TaskEntity } from "../../domain/entities/task.entity";
import moment from "moment-timezone";
import * as cron from "node-cron";
import { RecurringTaskSeriesEntity } from "../../domain/entities/recurring-task.entity";

export class TaskSchedulerService {
  private cronJob: cron.ScheduledTask | null = null;
  private healthy = false;

  constructor() {}

  async initialize(): Promise<void> {
    console.log("🚀 Task scheduler initializing...");
    console.log("📅 MONTHLY tasks will repeat every month with proper date handling");
    console.log("📅 YEARLY tasks will repeat every year with leap year support");

    try {
      // Run once on startup
      await this.processTasks();

      this.healthy = true;

      // Run every minute for better testing
      this.cronJob = cron.schedule("* * * * *", async () => {
        try {
          console.log(`🔄 Processing tasks at ${new Date().toISOString()}`);
          await this.processTasks();
        } catch (error) {
          console.error("❌ Scheduler processing failed:", error);
        }
      });
      console.log("✅ Task scheduler started (running every minute)");
    } catch (error) {
      console.error("❌ Scheduler initialization failed:", error);
      this.healthy = false;
    }
  }


  // ===== MAIN PROCESSING LOOP =====
  async processTasks(): Promise<void> {
    try {
      const startTime = Date.now();
      console.log(`🔄 Processing tasks at ${new Date().toISOString()}`);

      // 1. Check and deactivate expired series
      await this.deactivateExpiredSeries();

      // 2. ✅ Process override tasks first (RESCHEDULE/CUSTOM have priority)
      await this.processOverrideTasks();

      // 3. ✅ Create new recurring tasks (skip if SKIP override exists)
      await this.createRecurringTasks();

      // 4. Mark overdue tasks
      await this.markOverdueTasks();

      const endTime = Date.now();
      const duration = endTime - startTime;
      console.log(`✅ Task processing completed in ${duration}ms`);
    } catch (error) {
      console.error("❌ Task processing failed:", error);
      throw error;
    }
  }

  // ===== 1. DEACTIVATE EXPIRED SERIES =====
  private async deactivateExpiredSeries(): Promise<void> {
    try {
      const activeSeries = await prisma.recurringTaskSeries.findMany({
        where: {
          isActive: true,
          endDate: { not: null },
        },
        include: {
          user: { select: { timezone: true } },
        },
      });

      let deactivatedCount = 0;

      for (const series of activeSeries) {
        try {
          const userTimezone = series.user?.timezone || "America/Toronto";
          const userToday = moment().tz(userTimezone).startOf("day");
          const seriesEndDate = moment
            .tz(series.endDate!, userTimezone)
            .startOf("day");

          if (userToday.isAfter(seriesEndDate)) {
            await prisma.recurringTaskSeries.update({
              where: { id: series.id },
              data: { isActive: false },
            });

            deactivatedCount++;
            console.log(
              `📅 Deactivated expired series: "${
                series.title
              }" (ended ${seriesEndDate.format("YYYY-MM-DD")})`
            );
          }
        } catch (error) {
          console.error(
            `❌ Error checking expiry for series ${series.id}:`,
            error
          );
        }
      }

      if (deactivatedCount > 0) {
        console.log(`📊 Deactivated ${deactivatedCount} expired series`);
      }
    } catch (error) {
      console.error("❌ Error deactivating expired series:", error);
      throw error;
    }
  }

  // ===== 2. PROCESS OVERRIDE TASKS (RESCHEDULE/CUSTOM) =====
  private async processOverrideTasks(): Promise<void> {
    try {
      console.log("🔄 Processing override tasks...");

      // Find all RESCHEDULE/CUSTOM overrides for today
      const today = moment.utc().startOf("day").toDate();
      const tomorrow = moment.utc().add(1, "day").startOf("day").toDate();

      const todaysOverrides = await prisma.taskOverride.findMany({
        where: {
          overrideDate: {
            gte: today,
            lt: tomorrow,
          },
          overrideType: {
            in: [OverrideType.RESCHEDULE, OverrideType.CUSTOM],
          },
          recurringTaskSeries: {
            isActive: true,
          },
        },
        include: {
          recurringTaskSeries: {
            include: {
              user: { select: { timezone: true } },
            },
          },
        },
      });

      let created = 0;
      let skipped = 0;

      for (const override of todaysOverrides) {
        try {
          const series = override.recurringTaskSeries;
          const userTimezone = series.user?.timezone || "America/Toronto";
          const overrideDate = moment.tz(override.overrideDate!, userTimezone);

          // Check if task already exists for this override date
          const existingTask = await this.checkTaskExists(
            series.id,
            override.overrideDate!
          );

          if (!existingTask) {
            // Create task for override date
            await this.createTaskFromSeries(
              series,
              override.overrideDate!,
              override.overrideTitle || series.title,
              true, // Mark as override
              override.originalDate
            );

            created++;
            console.log(
              `🔄 Created override task: "${
                override.overrideTitle || series.title
              }" for ${overrideDate.format("YYYY-MM-DD")} ` +
                `(originally ${moment
                  .utc(override.originalDate)
                  .format("YYYY-MM-DD")})`
            );
          } else {
            skipped++;
          }
        } catch (error) {
          console.error(`❌ Error processing override ${override.id}:`, error);
        }
      }

      if (created > 0 || skipped > 0) {
        console.log(
          `📊 Overrides - Created: ${created}, Already exists: ${skipped}`
        );
      }
    } catch (error) {
      console.error("❌ Error processing override tasks:", error);
      throw error;
    }
  }

  // ===== 3. CREATE RECURRING TASKS (WITH SKIP OVERRIDE DETECTION) =====
  private async createRecurringTasks(): Promise<void> {
    try {
      const activeSeries = await prisma.recurringTaskSeries.findMany({
        where: { isActive: true },
        include: {
          user: { select: { timezone: true } },
        },
      });

      let created = 0;
      let alreadyExists = 0;
      let skipOverrideFound = 0;
      let rescheduleOverrideFound = 0;

      for (const series of activeSeries) {
        try {
          const userTimezone = series.user?.timezone || "America/Toronto";

          // Find next required task date
          const nextTaskDate = await this.getNextRequiredTaskDate(
            series,
            userTimezone
          );

          if (nextTaskDate) {
            const utcDate = moment
              .tz(nextTaskDate.format("YYYY-MM-DD"), userTimezone)
              .utc()
              .toDate();
              
            console.log(`🔄 [RECURRING] UTC date: ${moment(utcDate).format("YYYY-MM-DD HH:mm:ss")} UTC`);

            // ✅ PRIORITY 1: Check if there's a SKIP override for this date
            const hasSkipOverride = await this.checkSkipOverride(
              series.id,
              utcDate
            );

            if (hasSkipOverride) {
              skipOverrideFound++;
              console.log(
                `⏭️ Skipping task creation - SKIP override exists: "${series.title}" for ${nextTaskDate.format(
                  "YYYY-MM-DD"
                )}`
              );
              continue;
            }

            // ✅ PRIORITY 2: Check if there's a RESCHEDULE override for this original date
            const hasRescheduleOverride = await this.checkRescheduleOverride(
              series.id,
              utcDate
            );

            if (hasRescheduleOverride) {
              rescheduleOverrideFound++;
              console.log(
                `🔄 Skipping normal task - RESCHEDULE override exists: "${series.title}" for ${nextTaskDate.format(
                  "YYYY-MM-DD"
                )}`
              );
              continue; // Will be handled by processOverrideTasks
            }

            // ✅ PRIORITY 3: Check if task already exists normally
            const exists = await this.checkTaskExists(series.id, utcDate);
            
            if (!exists) {
              await this.createTaskFromSeries(series, utcDate);
              created++;

              console.log(`✅ Created task: "${series.title}" for ${nextTaskDate.format(
                "YYYY-MM-DD"
              )} (${series.repeat})`);
            } else {
              alreadyExists++;
            }
          }
        } catch (error) {
          console.error(`❌ Error processing series ${series.id}:`, error);
        }
      }

      if (
        created > 0 ||
        alreadyExists > 0 ||
        skipOverrideFound > 0 ||
        rescheduleOverrideFound > 0
      ) {
        console.log(
          `📊 Regular - Created: ${created}, Already exists: ${alreadyExists}, ` +
            `Skip overrides: ${skipOverrideFound}, Reschedule overrides: ${rescheduleOverrideFound}`
        );
      }
    } catch (error) {
      console.error("❌ Error creating recurring tasks:", error);
      throw error;
    }
  }

  // ===== 4. MARK OVERDUE TASKS =====
  private async markOverdueTasks(): Promise<void> {
    try {
      const yesterday = moment.utc().subtract(1, "day").startOf("day").toDate();
      const yesterdayEnd = moment
        .utc()
        .subtract(1, "day")
        .endOf("day")
        .toDate();

      const updateResult = await prisma.task.updateMany({
        where: {
          status: TaskStatus.PENDING,
          date: {
            gte: yesterday,
            lte: yesterdayEnd,
          },
        },
        data: {
          status: TaskStatus.OVERDUE,
        },
      });

      if (updateResult.count > 0) {
        console.log(
          `📅 Marked ${updateResult.count} tasks as overdue`
        );
      }
    } catch (error) {
      console.error("❌ Error marking overdue tasks:", error);
      throw error;
    }
  }

  // ===== HELPER: CHECK FOR SKIP OVERRIDE =====
  private async checkSkipOverride(
    seriesId: string,
    date: Date
  ): Promise<boolean> {
    const startOfDay = moment.utc(date).startOf("day").toDate();
    const endOfDay = moment.utc(date).endOf("day").toDate();

    const skipOverride = await prisma.taskOverride.findFirst({
      where: {
        recurringTaskSeriesId: seriesId,
        originalDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
        overrideType: OverrideType.SKIP,
      },
    });

    return !!skipOverride;
  }

  // ===== HELPER: CHECK FOR RESCHEDULE OVERRIDE =====
  private async checkRescheduleOverride(
    seriesId: string,
    originalDate: Date
  ): Promise<boolean> {
    const startOfDay = moment.utc(originalDate).startOf("day").toDate();
    const endOfDay = moment.utc(originalDate).endOf("day").toDate();

    const rescheduleOverride = await prisma.taskOverride.findFirst({
      where: {
        recurringTaskSeriesId: seriesId,
        originalDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
        overrideType: {
          in: [OverrideType.RESCHEDULE, OverrideType.CUSTOM],
        },
      },
    });

    return !!rescheduleOverride;
  }

  // ===== HELPER: GET NEXT REQUIRED TASK DATE =====
  private async getNextRequiredTaskDate(
    series: any,
    userTimezone: string
  ): Promise<moment.Moment | null> {
    try {
      const latestTask = await prisma.task.findFirst({
        where: { recurringTaskSeriesId: series.id },
        orderBy: { date: "desc" },
        select: { date: true, status: true },
      });

      const userNow = moment().tz(userTimezone);
      const userToday = userNow.startOf("day");
      const seriesStartDate = moment
        .tz(series.startDate, userTimezone)
        .startOf("day");

      if (!latestTask) {
        const startDate = moment.max(seriesStartDate, userToday);
        return this.shouldCreateTaskForDate(series, startDate)
          ? startDate
          : this.getNextValidDate(series, startDate, userTimezone);
      }

      const latestTaskDate = moment
        .tz(latestTask.date, userTimezone)
        .startOf("day");
        
      const nextDate = this.getNextValidDate(
        series,
        latestTaskDate,
        userTimezone
      );

      if (nextDate && nextDate.isSameOrBefore(userToday)) {
        return nextDate;
      }

      return null;
    } catch (error) {
      console.error("❌ Error getting next required task date:", error);
      return null;
    }
  }

  // ===== HELPER: CHECK IF SHOULD CREATE TASK FOR DATE =====
  private shouldCreateTaskForDate(series: any, date: moment.Moment): boolean {
    const startDate = moment.utc(series.startDate).startOf("day");

    if (date.isBefore(startDate, "day")) {
      return false;
    }

    if (series.endDate) {
      const endDate = moment.utc(series.endDate).startOf("day");
      if (date.isAfter(endDate, "day")) {
        return false;
      }
    }

    switch (series.repeat) {
      case RepeatType.DAILY:
        return true;

      case RepeatType.WEEKLY:
        return date.day() === startDate.day();

      case RepeatType.WEEKDAYS:
        const dayOfWeek = date.day();
        return dayOfWeek >= 1 && dayOfWeek <= 5;
        
      case RepeatType.MONTHLY:
        return this.checkMonthlyRepeat(series, date, startDate);

      case RepeatType.YEARLY:
        return this.checkYearlyRepeat(series, date, startDate);

      case RepeatType.CUSTOM:
        return this.checkCustomRepeat(series, date, startDate);

      default:
        return false;
    }
  }

  // ===== HELPER: CHECK CUSTOM REPEAT =====
  private checkCustomRepeat(
    series: any,
    date: moment.Moment,
    startDate: moment.Moment
  ): boolean {
    const selectedDays = (series.customRepeatDays || []).map((day: string) =>
      parseInt(day)
    );
    const interval = series.customRepeatInterval || 1;

    if (!selectedDays.includes(date.day())) {
      return false;
    }

    const weeksSinceStart = date.diff(startDate, "weeks");
    return weeksSinceStart % interval === 0;
  }

  // ===== HELPER: CHECK IF TASK EXISTS =====
  private async checkTaskExists(
    seriesId: string,
    date: Date
  ): Promise<boolean> {
    const startOfDay = moment.utc(date).startOf("day").toDate();
    const endOfDay = moment.utc(date).endOf("day").toDate();

    const existing = await prisma.task.findFirst({
      where: {
        recurringTaskSeriesId: seriesId,
        status: TaskStatus.PENDING,
        date: { gte: startOfDay, lte: endOfDay },
      },
      select: {
        id: true,
        date: true,
        title: true,
      },
    });

    return !!existing;
  }

  // ===== HELPER: CREATE TASK FROM SERIES =====
  private async createTaskFromSeries(
    series: any,
    date: Date,
    title?: string,
    isOverride: boolean = false,
    originalScheduledDate?: Date
  ): Promise<void> {
    console.log(`🔍 DEBUG: Creating task from series: ${series.id}`);
    console.log(`🔍 DEBUG: Series repeat type: ${series.repeat}`);
    console.log(`🔍 DEBUG: Task date: ${moment(date).format("YYYY-MM-DD HH:mm:ss")}`);
    
    try {
      const task = await prisma.task.create({
        data: {
          userId: series.userId,
          userSelectedSystemId: series.userSelectedSystemId,
          recurringTaskSeriesId: series.id,
          title: title || series.title,
          date: date,
          originalScheduledDate:
            originalScheduledDate || (isOverride ? date : undefined),
          status: TaskStatus.PENDING,
          isOverride: isOverride,
          notificationSent: false,
          reminderSent: false,
        },
      });
      
      console.log(`✅ DEBUG: Task created successfully: ${task.id}`);
      console.log(`✅ DEBUG: Task date: ${moment(task.date).format("YYYY-MM-DD HH:mm:ss")}`);
      
    } catch (error) {
      console.error(`❌ DEBUG: Failed to create task:`, error);
      throw error;
    }
  }

  // ===== TASK COMPLETION HANDLER =====
  async markTaskComplete(taskId: string): Promise<TaskEntity> {
    try {
      const completedTask = await prisma.task.update({
        where: { id: taskId },
        data: {
          status: TaskStatus.COMPLETED,
        },
        include: {
          recurringTaskSeries: {
            include: {
              user: { select: { timezone: true } },
            },
          },
        },
      });

      console.log(`✅ Task "${completedTask.title}" marked as complete`);

      // Immediately create next task if part of recurring series
      if (
        completedTask.recurringTaskSeries &&
        completedTask.recurringTaskSeries.isActive
      ) {
        console.log(`🔄 Creating next task for recurring series (${completedTask.recurringTaskSeries.repeat})`);

        await this.createNextTaskAfterCompletion(completedTask);
      }

      // Return as TaskEntity
      const { recurringTaskSeries, ...taskData } = completedTask;
      let recurringTaskSeriesEntity = undefined;
      if (recurringTaskSeries) {
        recurringTaskSeriesEntity = new RecurringTaskSeriesEntity({
          id: recurringTaskSeries.id,
          userId: recurringTaskSeries.userId,
          userSelectedSystemId: recurringTaskSeries.userSelectedSystemId,
          title: recurringTaskSeries.title,
          startDate: recurringTaskSeries.startDate,
          endDate: recurringTaskSeries.endDate,
          repeat: recurringTaskSeries.repeat,
          customRepeatDays: recurringTaskSeries.customRepeatDays,
          customRepeatInterval: recurringTaskSeries.customRepeatInterval,
          isActive: recurringTaskSeries.isActive,
          createdAt: recurringTaskSeries.createdAt,
          updatedAt: recurringTaskSeries.updatedAt,
        });
      }
      return new TaskEntity({
        ...taskData,
        userSelectedSystemId: taskData.userSelectedSystemId ?? undefined,
        recurringTaskSeriesId: taskData.recurringTaskSeriesId ?? undefined,
        originalScheduledDate: taskData.originalScheduledDate ?? undefined,
        recurringTaskSeries: recurringTaskSeriesEntity,
      });
    } catch (error) {
      console.error(`❌ Error marking task ${taskId} as complete:`, error);
      throw error;
    }
  }

private getNextValidDate(
  series: any,
  fromDate: moment.Moment,
  userTimezone: string
): moment.Moment | null {
  const startDate = moment.tz(series.startDate, userTimezone);
  
  // For different repeat types, calculate the proper next occurrence
  switch (series.repeat) {
    case RepeatType.DAILY:
      return fromDate.clone().add(1, "day");
    
    case RepeatType.WEEKLY:
      return this.getNextWeeklyDate(fromDate, startDate, series, userTimezone);
    
    case RepeatType.WEEKDAYS:
      return this.getNextWeekdayDate(fromDate, series, userTimezone);
      
    case RepeatType.MONTHLY:
      return this.getNextMonthlyDate(fromDate, startDate, series, userTimezone);
      
    case RepeatType.YEARLY:
      return this.getNextYearlyDate(fromDate, startDate, series, userTimezone);
    
    case RepeatType.CUSTOM:
      return this.getNextCustomDate(fromDate, startDate, series, userTimezone);
    
    default:
      console.log(`❌ Unknown repeat type: ${series.repeat}`);
      return null;
  }
}

// ===== ADD THESE NEW HELPER METHODS =====
private getNextWeeklyDate(
  fromDate: moment.Moment,
  startDate: moment.Moment,
  series: any,
  userTimezone: string
): moment.Moment | null {
  const targetDayOfWeek = startDate.day(); // Day of week from start date
  let nextDate = fromDate.clone();
  
  console.log(`📅 WEEKLY: Looking for next ${moment().day(targetDayOfWeek).format('dddd')} (day ${targetDayOfWeek}) from ${fromDate.format("YYYY-MM-DD")}`);
  
  // Find the next occurrence of the target day of week
  while (nextDate.day() !== targetDayOfWeek) {
    nextDate.add(1, 'day');
    
    if (series.endDate) {
      const endDate = moment.tz(series.endDate, userTimezone).startOf("day");
      if (nextDate.isAfter(endDate)) {
        console.log(`❌ Next weekly date ${nextDate.format("YYYY-MM-DD")} is after end date ${endDate.format("YYYY-MM-DD")}`);
        return null;
      }
    }
  }
  
  console.log(`📅 WEEKLY: Next date is ${nextDate.format("YYYY-MM-DD")} (${nextDate.format('dddd')})`);
  return nextDate;
}

private getNextWeekdayDate(
  fromDate: moment.Moment,
  series: any,
  userTimezone: string
): moment.Moment | null {
  let nextDate = fromDate.clone();
  
  console.log(`📅 WEEKDAYS: Looking for next weekday from ${fromDate.format("YYYY-MM-DD")}`);
  
  // Find next weekday (Monday = 1, Friday = 5)
  while (true) {
    const dayOfWeek = nextDate.day();
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      console.log(`📅 WEEKDAYS: Next date is ${nextDate.format("YYYY-MM-DD")} (${nextDate.format('dddd')})`);
      break;
    }
    nextDate.add(1, 'day');
    
    if (series.endDate) {
      const endDate = moment.tz(series.endDate, userTimezone).startOf("day");
      if (nextDate.isAfter(endDate)) {
        console.log(`❌ Next weekday date ${nextDate.format("YYYY-MM-DD")} is after end date ${endDate.format("YYYY-MM-DD")}`);
        return null;
      }
    }
  }
  
  return nextDate;
}

private getNextCustomDate(
  fromDate: moment.Moment,
  startDate: moment.Moment,
  series: any,
  userTimezone: string
): moment.Moment | null {
  const selectedDays = (series.customRepeatDays || []).map((day: string) => parseInt(day));
  const interval = series.customRepeatInterval || 1;
  
  console.log(`📅 CUSTOM: Looking for next custom date from ${fromDate.format("YYYY-MM-DD")}, selected days: ${selectedDays}, interval: ${interval}`);
  
  let nextDate = fromDate.clone();
  
  // Find next valid custom date
  for (let i = 0; i < 100; i++) { // Safety limit
    const dayOfWeek = nextDate.day();
    
    // Check if this day is selected
    if (selectedDays.includes(dayOfWeek)) {
      // Check if it matches the interval
      const weeksSinceStart = nextDate.diff(startDate, 'weeks');
      if (weeksSinceStart % interval === 0) {
        console.log(`📅 CUSTOM: Next date is ${nextDate.format("YYYY-MM-DD")} (${nextDate.format('dddd')})`);
        return nextDate;
      }
    }
    
    nextDate.add(1, 'day');
    
    if (series.endDate) {
      const endDate = moment.tz(series.endDate, userTimezone).startOf("day");
      if (nextDate.isAfter(endDate)) {
        console.log(`❌ Next custom date ${nextDate.format("YYYY-MM-DD")} is after end date ${endDate.format("YYYY-MM-DD")}`);
        return null;
      }
    }
  }
  
  console.log(`❌ Could not find next custom date within 100 days`);
  return null;
}


// ===== MONTHLY REPEAT HELPERS =====
private checkMonthlyRepeat(
  series: any,
  date: moment.Moment,
  startDate: moment.Moment
): boolean {
  // Monthly tasks should occur on the same day of month as start date
  // Handle special cases for month-end dates
  const startDay = startDate.date();
  const dateDay = date.date();
  
  // If start date was the last day of the month, schedule on the last day of each month
  if (startDay >= startDate.daysInMonth()) {
    return dateDay === date.daysInMonth();
  }
  
  // For regular dates, match the day of month
  // If the target day doesn't exist in this month (e.g., 31st in February), 
  // use the last day of the month
  const targetDay = Math.min(startDay, date.daysInMonth());
  return dateDay === targetDay;
}

private getNextMonthlyDate(
  fromDate: moment.Moment,
  startDate: moment.Moment,
  series: any,
  userTimezone: string
): moment.Moment | null {
  const startDay = startDate.date();
  
  console.log(`📅 MONTHLY: Looking for next monthly date from ${fromDate.format("YYYY-MM-DD")}, original day: ${startDay}`);
  
  // Start from next month
  let nextDate = fromDate.clone().add(1, 'month').startOf('month');
  
  // Handle month-end scheduling (e.g., Jan 31 -> Feb 28/29 -> Mar 31)
  if (startDay >= startDate.daysInMonth()) {
    // Original was scheduled on last day of month, so schedule on last day of next month
    nextDate = nextDate.endOf('month').startOf('day');
    console.log(`📅 MONTHLY: Scheduling on last day of month: ${nextDate.format("YYYY-MM-DD")}`);
  } else {
    // Schedule on the same day of month, or last day if month doesn't have enough days
    const targetDay = Math.min(startDay, nextDate.daysInMonth());
    nextDate = nextDate.date(targetDay);
    
    if (targetDay < startDay) {
      console.log(`📅 MONTHLY: Month has fewer days, scheduling on ${targetDay} instead of ${startDay}: ${nextDate.format("YYYY-MM-DD")}`);
    } else {
      console.log(`📅 MONTHLY: Next date is ${nextDate.format("YYYY-MM-DD")} (day ${targetDay})`);
    }
  }
  
  // Check end date constraint
  if (series.endDate) {
    const endDate = moment.tz(series.endDate, userTimezone).startOf("day");
    if (nextDate.isAfter(endDate)) {
      console.log(`❌ Next monthly date ${nextDate.format("YYYY-MM-DD")} is after end date ${endDate.format("YYYY-MM-DD")}`);
      return null;
    }
  }
  
  return nextDate;
}

// ===== YEARLY REPEAT HELPERS =====
private checkYearlyRepeat(
  series: any,
  date: moment.Moment,
  startDate: moment.Moment
): boolean {
  // Yearly tasks should occur on the same month and day as start date
  // Handle leap year edge case (Feb 29)
  const startMonth = startDate.month();
  const startDay = startDate.date();
  const dateMonth = date.month();
  const dateDay = date.date();
  
  // Must be same month
  if (dateMonth !== startMonth) {
    return false;
  }
  
  // Handle Feb 29 leap year case
  if (startMonth === 1 && startDay === 29) { // February 29
    if (date.isLeapYear()) {
      return dateDay === 29; // Leap year - Feb 29
    } else {
      return dateDay === 28; // Non-leap year - Feb 28
    }
  }
  
  // For all other dates, must match exactly
  return dateDay === startDay;
}

private getNextYearlyDate(
  fromDate: moment.Moment,
  startDate: moment.Moment,
  series: any,
  userTimezone: string
): moment.Moment | null {
  const startMonth = startDate.month();
  const startDay = startDate.date();
  
  console.log(`📅 YEARLY: Looking for next yearly date from ${fromDate.format("YYYY-MM-DD")}, original: ${startDate.format("MMM DD")}`);
  
  // Start from next year, same month and day
  let nextDate = fromDate.clone().add(1, 'year').month(startMonth).date(1);
  
  // Handle Feb 29 leap year case
  if (startMonth === 1 && startDay === 29) { // February 29
    if (nextDate.isLeapYear()) {
      nextDate = nextDate.date(29);
      console.log(`📅 YEARLY: Leap year, scheduling on Feb 29: ${nextDate.format("YYYY-MM-DD")}`);
    } else {
      nextDate = nextDate.date(28);
      console.log(`📅 YEARLY: Non-leap year, scheduling on Feb 28 instead of Feb 29: ${nextDate.format("YYYY-MM-DD")}`);
    }
  } else {
    // Regular yearly scheduling
    nextDate = nextDate.date(startDay);
    console.log(`📅 YEARLY: Next date is ${nextDate.format("YYYY-MM-DD")} (${nextDate.format("MMM DD")})`);
  }
  
  // Check end date constraint
  if (series.endDate) {
    const endDate = moment.tz(series.endDate, userTimezone).startOf("day");
    if (nextDate.isAfter(endDate)) {
      console.log(`❌ Next yearly date ${nextDate.format("YYYY-MM-DD")} is after end date ${endDate.format("YYYY-MM-DD")}`);
      return null;
    }
  }
  
  return nextDate;
}

// ===== REPLACE THE EXISTING createNextTaskAfterCompletion METHOD WITH THIS =====

async createNextTaskAfterCompletion(completedTask: any): Promise<void> {
  try {
    const series = completedTask.recurringTaskSeries;
    if (!series) {
      console.log(`⚠️ [COMPLETION] Task ${completedTask.id} is not part of a recurring series`);
      return;
    }
    
    console.log(`\n🔄 [COMPLETION] ========== TASK COMPLETED ==========`);
    console.log(`🔄 [COMPLETION] Completed task: ${completedTask.id} (${completedTask.title})`);
    console.log(`🔄 [COMPLETION] Task date: ${moment(completedTask.date).format("YYYY-MM-DD HH:mm:ss")}`);
    console.log(`🔄 [COMPLETION] Series type: ${series.repeat}`);
    console.log(`🔄 [COMPLETION] Series ID: ${series.id}`);
    console.log(`🔄 [COMPLETION] Current time: ${moment().format("YYYY-MM-DD HH:mm:ss")}`);
    
    // Get the next date based on the repeat type
    let nextDate: moment.Moment | null = null;
    
    // Use the standard method for all repeat types, including MONTHLY and YEARLY
    console.log(`🔄 [COMPLETION] Using standard method for ${series.repeat} task`);
    const userTimezone = series.user?.timezone || "America/Toronto";
    const completedDate = moment.tz(completedTask.date, userTimezone);
    
    nextDate = this.getNextValidDate(
      series, 
      completedDate, 
      userTimezone
    );

    if (!nextDate) {
      console.log(`⚠️ [COMPLETION] Could not calculate next date for task`);
      return;
    }
    
    console.log(`✅ [COMPLETION] Next date calculated: ${nextDate.format("YYYY-MM-DD HH:mm:ss")}`);
    
    // Convert to Date object for database storage
    const nextDateObj = nextDate.toDate();
    console.log(`🔄 [COMPLETION] Next date as Date object: ${moment(nextDateObj).format("YYYY-MM-DD HH:mm:ss")}`);
    
    // Check if task already exists
    const existingTask = await prisma.task.findFirst({
      where: {
        recurringTaskSeriesId: series.id,
        date: {
          gte: moment(nextDateObj).startOf('minute').toDate(),
          lte: moment(nextDateObj).endOf('minute').toDate()
        }
      }
    });
    
    if (existingTask) {
      console.log(`⚠️ [COMPLETION] Task already exists for this date: ${existingTask.id}`);
      return;
    }
    
    // Create the new task
    console.log(`🔄 [COMPLETION] Creating new task in database...`);
    const newTask = await prisma.task.create({
      data: {
        userId: series.userId,
        userSelectedSystemId: series.userSelectedSystemId,
        recurringTaskSeriesId: series.id,
        title: series.title,
        date: nextDateObj,
        status: "PENDING",
        isOverride: false,
        notificationSent: false,
        reminderSent: false
      }
    });
    
    console.log(`✅ [COMPLETION] Created new task: ${newTask.id}`);
    console.log(`✅ [COMPLETION] Scheduled for: ${moment(newTask.date).format("YYYY-MM-DD HH:mm:ss")}`);
    console.log(`🔄 [COMPLETION] ========== COMPLETION DONE ==========\n`);
    
  } catch (error) {
    console.error(`❌ [RECURRING] Error creating next task:`, error);
  }
}

  // ===== SCHEDULER CONTROL METHODS =====
  // Removed test mode methods as they're no longer needed

  getStatus(): {
    healthy: boolean;
    isRunning: boolean;
    nextRun?: string;
  } {
    return {
      healthy: this.healthy,
      isRunning: !!this.cronJob,
      nextRun: moment()
        .add(15 - (moment().minute() % 15), "minutes")
        .startOf("minute")
        .format("HH:mm:ss"),
    };
  }

  isHealthy(): boolean {
    return this.healthy;
  }

  shutdown(): void {
    console.log("🔌 Shutting down task scheduler");

    if (this.cronJob) {
      this.cronJob.stop();
      this.cronJob.destroy();
      this.cronJob = null;
    }

    this.healthy = false;
  }

  async triggerManually(): Promise<{ success: boolean; message: string }> {
    try {
      console.log("🔧 Manual trigger started...");
      await this.processTasks();
      return {
        success: true,
        message: "Task processing completed successfully",
      };
    } catch (error) {
      return {
        success: false,
        message: `Task processing failed: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      };
    }
  }


  async getStats(): Promise<{
    activeSeries: number;
    activeSeriesWithEndDate: number;
    totalTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    tasksCreatedToday: number;
    overrideTasks: number; // ✅ NEW
    totalOverrides: number; // ✅ NEW
  }> {
    const today = moment().startOf("day").toDate();
    const tomorrow = moment().add(1, "day").startOf("day").toDate();

    const [
      activeSeries,
      activeSeriesWithEndDate,
      totalTasks,
      pendingTasks,
      overdueTasks,
      tasksCreatedToday,
      overrideTasks,
      totalOverrides,
    ] = await Promise.all([
      prisma.recurringTaskSeries.count({ where: { isActive: true } }),
      prisma.recurringTaskSeries.count({
        where: { isActive: true, endDate: { not: null } },
      }),
      prisma.task.count(),
      prisma.task.count({ where: { status: TaskStatus.PENDING } }),
      prisma.task.count({ where: { status: TaskStatus.OVERDUE } }),
      prisma.task.count({ where: { createdAt: { gte: today, lt: tomorrow } } }),
      prisma.task.count({ where: { isOverride: true } }),
      prisma.taskOverride.count(),
    ]);

    return {
      activeSeries,
      activeSeriesWithEndDate,
      totalTasks,
      pendingTasks,
      overdueTasks,
      tasksCreatedToday,
      overrideTasks,
      totalOverrides,
    };
  }
}

// ===== SINGLETON INSTANCE =====
export const taskSchedulerService = new TaskSchedulerService();