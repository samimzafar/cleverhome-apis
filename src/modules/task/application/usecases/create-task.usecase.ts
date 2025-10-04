// task/application/create-task.usecase.ts

import { RepeatType, TaskStatus } from "@prisma/client";
import { TaskEntity } from "../../domain/entities/task.entity";
import { RecurringTaskSeriesEntity } from "../../domain/entities/recurring-task.entity";
import { TaskRepository } from "../../domain/repositories/task.repository";
import { RecurringTaskSeriesRepository } from "../../domain/repositories/recursive-task.repository";
import { UserSelectedSystemRepository } from "../../../system/domain/repositories/userSelectedSystems.repository";
import moment from "moment-timezone";

interface CreateTaskRequest {
  userId: string;
  userSelectedSystemId: string;
  title: string;
  date: string; // Format: YYYY-MM-DD
  repeat?: RepeatType;
  customRepeatDays?: string[];
  customRepeatInterval?: number;
  endDate?: string; // ✅ NEW: Optional end date
}

interface CreateTaskResponse {
  task: TaskEntity;
  series?: RecurringTaskSeriesEntity;
}

export class CreateTaskUseCase {
  constructor(
    private taskRepository: TaskRepository,
    private recurringTaskSeriesRepository: RecurringTaskSeriesRepository,
    private userSelectedSystemRepository: UserSelectedSystemRepository
  ) {}

  async execute(request: CreateTaskRequest): Promise<CreateTaskResponse> {
    // ✅ Validate userSelectedSystemId
    if (!request.userSelectedSystemId) {
      throw new Error("User selected system ID is required");
    }

    // ✅ Verify user selected system exists and belongs to user
    const userSelectedSystem = await this.userSelectedSystemRepository.findById(
      request.userSelectedSystemId
    );
    if (!userSelectedSystem) {
      throw new Error("User selected system not found");
    }

    if (userSelectedSystem.userId !== request.userId) {
      throw new Error(
        "User selected system does not belong to the current user"
      );
    }

    // ✅ Validate and parse date
    const dateOnly = moment.utc(request.date, "YYYY-MM-DD", true); // true = strict parsing
    if (!dateOnly.isValid()) {
      throw new Error("Invalid date format. Use YYYY-MM-DD format");
    }

    // ✅ Check if date is in the past
    const today = moment.utc().startOf("day");
    if (dateOnly.isBefore(today)) {
      throw new Error(
        "Cannot schedule task to past date. Please select today or a future date."
      );
    }

    // ✅ ENSURE we get the exact date specified, not shifted by timezone
    const utcDate = dateOnly.startOf("day").toDate();

    // ✅ NEW: Validate endDate if provided
    let endDate: Date | undefined;
    if (request.endDate) {
      const endDateMoment = moment.utc(request.endDate, "YYYY-MM-DD", true);
      if (!endDateMoment.isValid()) {
        throw new Error("Invalid end date format. Use YYYY-MM-DD format");
      }

      if (endDateMoment.isSameOrBefore(dateOnly)) {
        throw new Error("End date must be after start date");
      }

      endDate = endDateMoment.startOf("day").toDate();
    }

    const repeat = request.repeat || RepeatType.NO_REPEAT;

    // ✅ Validate custom repeat configuration
    if (repeat === RepeatType.CUSTOM) {
      if (!request.customRepeatDays || request.customRepeatDays.length === 0) {
        throw new Error(
          "Custom repeat days are required when repeat type is CUSTOM"
        );
      }

      const validDays = ["0", "1", "2", "3", "4", "5", "6"];
      const invalidDays = request.customRepeatDays.filter(
        (day) => !validDays.includes(day)
      );
      if (invalidDays.length > 0) {
        throw new Error(
          `Invalid custom repeat days: ${invalidDays.join(", ")}`
        );
      }
    }

    console.log(`📅 Input date: ${request.date}`);
    console.log(`📅 Parsed UTC date: ${utcDate.toISOString()}`);
    console.log(`📅 Display date: ${moment.utc(utcDate).format("YYYY-MM-DD")}`);
    if (endDate) {
      console.log(`📅 End date: ${moment.utc(endDate).format("YYYY-MM-DD")}`);
    }

    // ✅ NEW: Log recurrence information for recurring tasks
    if (repeat !== RepeatType.NO_REPEAT) {
      this.logRecurrenceInfo(repeat, utcDate, endDate, request.customRepeatDays, request.customRepeatInterval);
    }

    let seriesId: string | undefined = undefined;
    let createdSeries: RecurringTaskSeriesEntity | undefined = undefined;

    // ✅ Create RecurringTaskSeries for recurring tasks
    if (repeat !== RepeatType.NO_REPEAT) {
      const series = new RecurringTaskSeriesEntity({
        userId: request.userId,
        userSelectedSystemId: request.userSelectedSystemId,
        title: request.title,
        startDate: utcDate,
        endDate: endDate ?? null, 
        repeat: repeat,
        customRepeatDays:
          repeat === RepeatType.CUSTOM ? request.customRepeatDays : [],
        customRepeatInterval:
          repeat === RepeatType.CUSTOM ? request.customRepeatInterval || 1 : 1,
        isActive: true,
      });

      createdSeries = await this.recurringTaskSeriesRepository.create(series);
      seriesId = createdSeries.id;

      console.log(
        `✅ Created recurring task series: ${seriesId}${
          endDate ? " with end date" : ""
        }`
      );
    }

    // Create the first task instance
    const task = new TaskEntity({
      userId: request.userId,
      userSelectedSystemId: request.userSelectedSystemId,
      recurringTaskSeriesId: seriesId,
      title: request.title,
      date: utcDate,
      status: TaskStatus.PENDING,
      userSelectedSystem: userSelectedSystem,
    });

    const createdTask = await this.taskRepository.create(task);

    console.log(
      `✅ Created task: ${createdTask.id} ${
        seriesId ? "(recurring)" : "(one-time)"
      }`
    );

    return {
      task: createdTask,
      series: createdSeries,
    };
  }

  // ✅ NEW: Log recurrence information to help users understand scheduling
  private logRecurrenceInfo(
    repeat: RepeatType, 
    startDate: Date, 
    endDate: Date | undefined, 
    customRepeatDays?: string[], 
    customRepeatInterval?: number
  ): void {
    const startDateDisplay = moment.utc(startDate).format("YYYY-MM-DD");
    const startDateFormatted = moment.utc(startDate).format("dddd, MMMM Do, YYYY");
    
    console.log(`\n🔄 ===== RECURRING TASK SCHEDULE =====`);
    console.log(`📅 Start Date: ${startDateDisplay} (${startDateFormatted})`);
    console.log(`🔁 Repeat Type: ${repeat}`);

    // Calculate and show next few occurrences
    const nextOccurrences = this.calculateNextOccurrences(repeat, startDate, endDate, customRepeatDays, customRepeatInterval);
    
    if (nextOccurrences.length > 0) {
      console.log(`📆 Next 5 scheduled occurrences:`);
      nextOccurrences.forEach((date, index) => {
        const dateDisplay = moment.utc(date).format("YYYY-MM-DD");
        const dateFormatted = moment.utc(date).format("dddd, MMM Do");
        console.log(`   ${index + 1}. ${dateDisplay} (${dateFormatted})`);
      });
    }

    if (endDate) {
      const endDateDisplay = moment.utc(endDate).format("YYYY-MM-DD");
      const endDateFormatted = moment.utc(endDate).format("dddd, MMMM Do, YYYY");
      console.log(`🏁 End Date: ${endDateDisplay} (${endDateFormatted})`);
    } else {
      console.log(`♾️  End Date: No end date (continues indefinitely)`);
    }

    // Add specific information based on repeat type
    switch (repeat) {
      case RepeatType.MONTHLY:
        const dayOfMonth = moment.utc(startDate).date();
        if (dayOfMonth >= moment.utc(startDate).daysInMonth()) {
          console.log(`ℹ️  Monthly scheduling: Last day of each month`);
        } else {
          console.log(`ℹ️  Monthly scheduling: Day ${dayOfMonth} of each month (or last day if month has fewer days)`);
        }
        break;
      
      case RepeatType.YEARLY:
        const monthDay = moment.utc(startDate).format("MMMM Do");
        if (moment.utc(startDate).format("MM-DD") === "02-29") {
          console.log(`ℹ️  Yearly scheduling: ${monthDay} (Feb 28 in non-leap years)`);
        } else {
          console.log(`ℹ️  Yearly scheduling: ${monthDay} each year`);
        }
        break;
      
      case RepeatType.CUSTOM:
        if (customRepeatDays && customRepeatDays.length > 0) {
          const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          const selectedDayNames = customRepeatDays.map(day => dayNames[parseInt(day)]).join(', ');
          const intervalText = customRepeatInterval && customRepeatInterval > 1 ? ` every ${customRepeatInterval} weeks` : '';
          console.log(`ℹ️  Custom scheduling: ${selectedDayNames}${intervalText}`);
        }
        break;
    }

    console.log(`=====================================\n`);
  }

  // ✅ NEW: Calculate next few occurrences for display
  private calculateNextOccurrences(
    repeat: RepeatType, 
    startDate: Date, 
    endDate: Date | undefined, 
    customRepeatDays?: string[], 
    customRepeatInterval?: number
  ): Date[] {
    const occurrences: Date[] = [];
    let currentDate = moment.utc(startDate);
    const maxOccurrences = 5;
    const maxDaysToCheck = 365 * 2; // Prevent infinite loops
    let daysChecked = 0;

    while (occurrences.length < maxOccurrences && daysChecked < maxDaysToCheck) {
      const nextDate = this.getNextOccurrence(currentDate, startDate, repeat, customRepeatDays, customRepeatInterval);
      
      if (!nextDate) break;
      
      // Check if within end date
      if (endDate && nextDate.isAfter(moment.utc(endDate))) break;
      
      occurrences.push(nextDate.toDate());
      currentDate = nextDate;
      daysChecked++;
    }

    return occurrences;
  }

  // ✅ NEW: Get next occurrence based on repeat type
  private getNextOccurrence(
    fromDate: moment.Moment, 
    originalStartDate: Date, 
    repeat: RepeatType, 
    customRepeatDays?: string[], 
    customRepeatInterval?: number
  ): moment.Moment | null {
    const startDate = moment.utc(originalStartDate);
    
    switch (repeat) {
      case RepeatType.DAILY:
        return fromDate.clone().add(1, 'day');
      
      case RepeatType.WEEKLY:
        return fromDate.clone().add(1, 'week');
      
      case RepeatType.WEEKDAYS:
        let nextWeekday = fromDate.clone().add(1, 'day');
        while (nextWeekday.day() === 0 || nextWeekday.day() === 6) { // Skip weekends
          nextWeekday.add(1, 'day');
        }
        return nextWeekday;
      
      case RepeatType.MONTHLY:
        return this.getNextMonthlyOccurrence(fromDate, startDate);
      
      case RepeatType.YEARLY:
        return this.getNextYearlyOccurrence(fromDate, startDate);
      
      case RepeatType.CUSTOM:
        return this.getNextCustomOccurrence(fromDate, startDate, customRepeatDays, customRepeatInterval);
      
      default:
        return null;
    }
  }

  // ✅ NEW: Monthly occurrence calculation
  private getNextMonthlyOccurrence(fromDate: moment.Moment, startDate: moment.Moment): moment.Moment {
    const startDay = startDate.date();
    let nextDate = fromDate.clone().add(1, 'month').startOf('month');
    
    // Handle month-end scheduling
    if (startDay >= startDate.daysInMonth()) {
      return nextDate.endOf('month').startOf('day');
    } else {
      const targetDay = Math.min(startDay, nextDate.daysInMonth());
      return nextDate.date(targetDay);
    }
  }

  // ✅ NEW: Yearly occurrence calculation  
  private getNextYearlyOccurrence(fromDate: moment.Moment, startDate: moment.Moment): moment.Moment {
    const startMonth = startDate.month();
    const startDay = startDate.date();
    let nextDate = fromDate.clone().add(1, 'year').month(startMonth).date(1);
    
    // Handle Feb 29 leap year case
    if (startMonth === 1 && startDay === 29) {
      if (nextDate.isLeapYear()) {
        return nextDate.date(29);
      } else {
        return nextDate.date(28);
      }
    } else {
      return nextDate.date(startDay);
    }
  }

  // ✅ NEW: Custom occurrence calculation
  private getNextCustomOccurrence(
    fromDate: moment.Moment, 
    startDate: moment.Moment, 
    customRepeatDays?: string[], 
    customRepeatInterval?: number
  ): moment.Moment | null {
    if (!customRepeatDays || customRepeatDays.length === 0) return null;
    
    const selectedDays = customRepeatDays.map(day => parseInt(day));
    const interval = customRepeatInterval || 1;
    let nextDate = fromDate.clone().add(1, 'day');
    
    for (let i = 0; i < 100; i++) { // Safety limit
      const dayOfWeek = nextDate.day();
      
      if (selectedDays.includes(dayOfWeek)) {
        const weeksSinceStart = nextDate.diff(startDate, 'weeks');
        if (weeksSinceStart % interval === 0) {
          return nextDate;
        }
      }
      
      nextDate.add(1, 'day');
    }
    
    return null;
  }
}
