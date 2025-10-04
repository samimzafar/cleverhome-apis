import { TaskEntity } from "../../domain/entities/task.entity";
import { RecurringTaskSeriesEntity } from "../../domain/entities/recurring-task.entity";
import { TaskOverrideEntity, OverrideType } from "../../domain/entities/task-override.entity";
import { TaskRepository } from "../../domain/repositories/task.repository";
import { RecurringTaskSeriesRepository } from "../../domain/repositories/recursive-task.repository";
import { TaskOverrideRepository } from "../../domain/repositories/task-override.repository";
import { prisma } from "../../../../config/Prisma/prisma";
import moment from "moment-timezone";
import { RepeatType, TaskStatus } from "@prisma/client";

// ✅ SIMPLIFIED INTERFACES - Removed this_and_future scope
interface UpdateTaskRequest {
  taskId: string;
  userId: string;
  title?: string;
  date?: string; // Format: YYYY-MM-DD
  status?: TaskStatus;
  // Recurring conversion fields
  repeat?: RepeatType;
  customRepeatDays?: string[];
  customRepeatInterval?: number;
  endDate?: string | null;
  allowPastDate?: boolean;
  allowOverride?: boolean; // For date overrides
}

interface UpdateTaskResponse {
  task: TaskEntity;
  series?: RecurringTaskSeriesEntity;
  override?: TaskOverrideEntity;
  conversionPerformed?: {
    from: 'one_time' | 'recurring';
    to: 'one_time' | 'recurring';
    operation: string;
  };
  overrideApplied?: boolean;
}

// ✅ BULLETPROOF: Timezone utility functions
// ✅ UPDATED BACKEND: Fixed TimezoneUtils Class
class TimezoneUtils {
  static async getUserTimezone(userId: string): Promise<string> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { timezone: true }
      });
      
      return user?.timezone || 'America/Toronto';
    } catch (error) {
      console.error('❌ Error getting user timezone:', error);
      return 'America/Toronto';
    }
  }

  // ✅ FIXED: Simple, reliable date conversion (no timezone dependency)
  static dateStringToUTC(dateString: string, userTimezone: string): Date {
    console.log(`🔄 Converting date "${dateString}" (ignoring timezone for reliability)`);
    
    // Validate input format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      throw new Error(`Invalid date format: ${dateString}. Expected YYYY-MM-DD`);
    }
    
    // Parse components directly (no timezone interpretation)
    const [year, month, day] = dateString.split('-').map(Number);
    
    // Validate components
    if (year < 1900 || year > 2100) {
      throw new Error(`Invalid year: ${year}. Must be between 1900 and 2100`);
    }
    if (month < 1 || month > 12) {
      throw new Error(`Invalid month: ${month}. Must be between 1 and 12`);
    }
    if (day < 1 || day > 31) {
      throw new Error(`Invalid day: ${day}. Must be between 1 and 31`);
    }
    
    // Create UTC date directly from components (timezone-independent)
    const utcDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
    
    // Verify the date is valid (handles leap years, month lengths)
    if (utcDate.getUTCFullYear() !== year || 
        utcDate.getUTCMonth() !== month - 1 || 
        utcDate.getUTCDate() !== day) {
      throw new Error(`Invalid date: ${dateString} (e.g., Feb 30th doesn't exist)`);
    }
    
    console.log(`📅 Input: "${dateString}"`);
    console.log(`📅 UTC result: ${utcDate.toISOString()}`);
    console.log(`📅 Verification: ${utcDate.getUTCFullYear()}-${String(utcDate.getUTCMonth() + 1).padStart(2, '0')}-${String(utcDate.getUTCDate()).padStart(2, '0')}`);
    
    return utcDate;
  }

  // ✅ FIXED: Simple display extraction (no timezone conversion)
  static displayDateInUserTimezone(utcDate: Date, userTimezone: string): string {
    // Extract date components directly from UTC date
    const year = utcDate.getUTCFullYear();
    const month = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(utcDate.getUTCDate()).padStart(2, '0');
    
    const dateString = `${year}-${month}-${day}`;
    
    console.log(`📅 Display: ${utcDate.toISOString()} -> ${dateString}`);
    
    return dateString;
  }

  // ✅ SAFE: Date comparison without timezone issues
  static compareDatesOnly(date1: Date, date2: Date): number {
    const date1String = date1.toISOString().split('T')[0];
    const date2String = date2.toISOString().split('T')[0];
    
    return date1String.localeCompare(date2String);
  }

  // ✅ VALIDATION: Check if date string is valid format
  static isValidDateString(dateString: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return false;
    }
    
    const [year, month, day] = dateString.split('-').map(Number);
    const testDate = new Date(Date.UTC(year, month - 1, day));
    
    return testDate.getUTCFullYear() === year && 
           testDate.getUTCMonth() === month - 1 && 
           testDate.getUTCDate() === day;
  }

  // ✅ SAFETY: Detect suspicious date shifts
  static validateReasonableDate(utcDate: Date, context: string = ""): void {
    const now = new Date();
    const diffMs = Math.abs(utcDate.getTime() - now.getTime());
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    
    console.log(`🔍 Date validation (${context}): ${Math.round(diffDays)} days from now`);
    
    if (diffDays > 365 * 2) { // More than 2 years
      console.error(`❌ SUSPICIOUS DATE DETECTED:`);
      console.error(`❌ Date: ${utcDate.toISOString()}`);
      console.error(`❌ Days from now: ${Math.round(diffDays)}`);
      console.error(`❌ Context: ${context}`);
      
      throw new Error(`Date is ${Math.round(diffDays)} days from now, which seems unreasonable. Please check your input.`);
    }
    
    if (diffDays > 90) {
      console.warn(`⚠️ Date is ${Math.round(diffDays)} days from now - please verify this is correct`);
    }
  }

  // ✅ DEBUGGING: Comprehensive date analysis
  static debugDateConversion(inputDate: string, userTimezone: string): void {
    console.log('\n🔍 DATE CONVERSION DEBUG');
    console.log('==========================');
    console.log(`Input: "${inputDate}"`);
    console.log(`User timezone: ${userTimezone}`);
    
    try {
      // Our simple method
      const result = this.dateStringToUTC(inputDate, userTimezone);
      console.log(`Converted: ${result.toISOString()}`);
      
      // Verify round-trip
      const display = this.displayDateInUserTimezone(result, userTimezone);
      console.log(`Display: "${display}"`);
      console.log(`Round-trip success: ${display === inputDate}`);
      
      // Check if reasonable
      const now = new Date();
      const diffDays = (result.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
      console.log(`Days from now: ${Math.round(diffDays)}`);
      console.log(`Reasonable: ${Math.abs(diffDays) < 365}`);
      
    } catch (error) {
      console.error(`❌ Error in conversion: ${error}`);
    }
    
    console.log('==========================\n');
  }

  // ❌ DEPRECATED: Remove timezone-dependent methods
  static utcToUserTimezone(utcDate: Date, userTimezone: string): never {
    throw new Error('❌ DEPRECATED: utcToUserTimezone removed to prevent timezone bugs. Use displayDateInUserTimezone instead.');
  }
}

export class UpdateTaskUseCase {
  constructor(
    private taskRepository: TaskRepository,
    private recurringTaskSeriesRepository: RecurringTaskSeriesRepository,
    private taskOverrideRepository: TaskOverrideRepository
  ) {}

  async execute(request: UpdateTaskRequest): Promise<UpdateTaskResponse> {
    // 1. Validate task exists and belongs to user
    const existingTask = await this.taskRepository.findById(request.taskId);
    if (!existingTask) {
      throw new Error("Task not found");
    }

    if (existingTask.userId !== request.userId) {
      throw new Error("Task does not belong to the current user");
    }

    // ✅ Get user's timezone
    const userTimezone = await TimezoneUtils.getUserTimezone(request.userId);
    console.log(`🌍 User timezone: ${userTimezone}`);

    const isRecurring = !!existingTask.recurringTaskSeriesId;
    const conversionRequested = request.repeat !== undefined;
    
    // 2. Handle recurring conversions first (if requested)
    let conversionResult = null;
    let updatedTask = existingTask;
    let series = undefined;

    if (conversionRequested) {
      const conversionResponse = await this.handleRecurringConversion(existingTask, request, userTimezone);
      updatedTask = conversionResponse.task;
      series = conversionResponse.series;
      conversionResult = conversionResponse.conversion;
    }

    // 3. ✅ SIMPLIFIED: Always use "this_only" logic
    const result = await this.updateThisOnly(updatedTask, request, userTimezone);
    updatedTask = result.task;
    const overrideCreated = result.override;
    const overrideApplied = !!result.override;

    // 4. Log results
    const logMessage = conversionResult 
      ? `✅ Updated task ${request.taskId} with conversion (${conversionResult.from} → ${conversionResult.to})`
      : overrideApplied
      ? `✅ Updated task ${request.taskId} with override`
      : `✅ Updated task ${request.taskId}`;
    
    console.log(logMessage);

    return {
      task: updatedTask,
      series,
      override: overrideCreated,
      conversionPerformed: conversionResult || undefined,
      overrideApplied
    };
  }

  // ✅ SIMPLIFIED: THIS_ONLY with proper timezone handling
 // ✅ UPDATED: Fixed updateThisOnly method
private async updateThisOnly(
  task: TaskEntity,
  request: UpdateTaskRequest,
  userTimezone: string
): Promise<{ task: TaskEntity; override?: TaskOverrideEntity }> {
  const updateData: Partial<TaskEntity> = {};
  let hasUpdates = false;
  let overrideCreated: TaskOverrideEntity | undefined = undefined;

  // 1. Title update
  if (request.title !== undefined) {
    updateData.title = request.title;
    hasUpdates = true;
    console.log(`📝 Updating title: "${request.title}"`);
  }

  // 2. Status update
  if (request.status !== undefined) {
    updateData.status = request.status;
    hasUpdates = true;
    console.log(`📝 Setting status: ${request.status}`);
  }

  // 3. ✅ FIXED: Simplified date update (no complex timezone logic)
  if (request.date !== undefined) {
    console.log(`📅 Processing date update: "${request.date}"`);
    
    // ✅ STEP 1: Validate input format
    if (!TimezoneUtils.isValidDateString(request.date)) {
      throw new Error(`Invalid date format: "${request.date}". Expected YYYY-MM-DD`);
    }

    // ✅ STEP 2: Convert using simple, reliable method
    let utcDate: Date;
    try {
      utcDate = TimezoneUtils.dateStringToUTC(request.date, userTimezone);
      
      // ✅ STEP 3: Safety check for unreasonable dates
      TimezoneUtils.validateReasonableDate(utcDate, `task ${task.id} date update`);
      
    } catch (error) {
      console.error(`❌ Date conversion failed: ${error}`);
      throw new Error(`Failed to process date "${request.date}": ${error}`);
    }

    // ✅ STEP 4: Verify round-trip consistency
    const displayDate = TimezoneUtils.displayDateInUserTimezone(utcDate, userTimezone);
    if (displayDate !== request.date) {
      console.error(`❌ ROUND-TRIP FAILED:`);
      console.error(`❌ Input: "${request.date}"`);
      console.error(`❌ Display: "${displayDate}"`);
      throw new Error(`Date conversion failed round-trip test. Input: "${request.date}", Result: "${displayDate}"`);
    }

    // ✅ STEP 5: Past date validation (if required)
    if (!request.allowPastDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Simple date comparison using display format
      const todayString = TimezoneUtils.displayDateInUserTimezone(today, userTimezone);
      
      if (request.date < todayString) {
        throw new Error(`Cannot reschedule task to past date. Today: ${todayString}, Requested: ${request.date}`);
      }
    }

    // ✅ STEP 6: Pattern violation check (for recurring tasks)
    if (task.recurringTaskSeriesId && !request.repeat) {
      // Convert to moment for pattern checking (this is safe since it's just for day-of-week)
      const inputDateMoment = moment.utc(request.date, "YYYY-MM-DD");
      const violatesPattern = await this.checkPatternViolation(task, inputDateMoment);
      
      if (violatesPattern && !request.allowOverride) {
        const series = await this.recurringTaskSeriesRepository.findById(task.recurringTaskSeriesId);
        const errorMessage = this.generatePatternViolationError(series, inputDateMoment);
        throw new Error(errorMessage + ' Set "allowOverride": true to override the pattern.');
      }

      // Handle overrides if needed
      if (violatesPattern && request.allowOverride) {
        const originalDate = task.originalScheduledDate || task.date;
        const existingOverride = await this.taskOverrideRepository.findBySeriesAndDate(
          task.recurringTaskSeriesId, 
          originalDate
        );

        if (existingOverride) {
          console.log(`🔄 Updating existing RESCHEDULE override for task ${task.id}`);
          
          overrideCreated = await this.taskOverrideRepository.update(existingOverride.id, {
            overrideDate: utcDate,
            overrideTitle: request.title || null,
            overrideType: OverrideType.RESCHEDULE
          });
        } else {
          console.log(`🔄 Creating RESCHEDULE override for task ${task.id}`);
          
          const override = new TaskOverrideEntity({
            recurringTaskSeriesId: task.recurringTaskSeriesId,
            originalDate: originalDate,
            overrideDate: utcDate,
            overrideTitle: request.title || null,
            overrideType: OverrideType.RESCHEDULE
          });

          overrideCreated = await this.taskOverrideRepository.create(override);
        }
        
        updateData.originalScheduledDate = task.originalScheduledDate || task.date;
        updateData.isOverride = true;
        
        console.log(`✅ RESCHEDULE override created/updated`);
      }
    }

    // ✅ STEP 7: Store the converted date
    updateData.date = utcDate;
    hasUpdates = true;
    
    // ✅ STEP 8: Auto-update OVERDUE status to PENDING when date is changed
    if (task.status === TaskStatus.OVERDUE && request.status === undefined) {
      updateData.status = TaskStatus.PENDING;
      console.log(`📝 Auto-updating status from OVERDUE to PENDING (date was changed)`);
    }
    
    console.log(`✅ Date processing complete:`);
    console.log(`📅 Input: "${request.date}"`);
    console.log(`📅 Stored: ${utcDate.toISOString()}`);
    console.log(`📅 Round-trip: "${displayDate}"`);
  }

  // 4. Apply updates
  let updatedTask = task;
  if (hasUpdates) {
    updatedTask = await this.taskRepository.update(task.id, updateData);
    
    // ✅ FINAL VERIFICATION: Log the results
    if (request.date) {
      const storedDisplay = TimezoneUtils.displayDateInUserTimezone(updatedTask.date, userTimezone);
      const daysFromNow = (updatedTask.date.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24);
      
      console.log(`🔍 FINAL VERIFICATION:`);
      console.log(`📅 Input: "${request.date}"`);
      console.log(`📅 Stored: ${updatedTask.date.toISOString()}`);
      console.log(`📅 Displays as: "${storedDisplay}"`);
      console.log(`📅 Days from now: ${Math.round(daysFromNow)}`);
      console.log(`✅ Success: ${storedDisplay === request.date && Math.abs(daysFromNow) < 365}`);
    }
    
    console.log(`✅ Task updated successfully`);
  }

  return { task: updatedTask, override: overrideCreated };
}

// ✅ UPDATED: Simplified recurring conversion methods
private async convertToRecurring(
  task: TaskEntity,
  request: UpdateTaskRequest,
  userTimezone: string
): Promise<{
  task: TaskEntity;
  series: RecurringTaskSeriesEntity;
  conversion: { from: 'one_time'; to: 'recurring'; operation: string };
}> {
  
  // Validate recurring parameters
  if (request.repeat === RepeatType.CUSTOM) {
    if (!request.customRepeatDays || request.customRepeatDays.length === 0) {
      throw new Error("Custom repeat days are required when repeat type is CUSTOM");
    }
  }

  // ✅ FIXED: Simple end date validation
  let endDate: Date | undefined;
  if (request.endDate) {
    if (!TimezoneUtils.isValidDateString(request.endDate)) {
      throw new Error("Invalid end date format. Use YYYY-MM-DD format");
    }
    
    endDate = TimezoneUtils.dateStringToUTC(request.endDate, userTimezone);
    TimezoneUtils.validateReasonableDate(endDate, "recurring task end date");
    
    // Simple date comparison
    const taskDisplay = TimezoneUtils.displayDateInUserTimezone(task.date, userTimezone);
    if (request.endDate <= taskDisplay) {
      throw new Error(`End date (${request.endDate}) must be after task date (${taskDisplay})`);
    }
  }

  console.log(`🔄 Converting one-time task ${task.id} to recurring (${request.repeat})`);

  // Create recurring task series
  const series = new RecurringTaskSeriesEntity({
    userId: task.userId,
    userSelectedSystemId: task.userSelectedSystemId!,
    title: task.title,
    startDate: task.date,
    endDate: endDate ?? null,
    repeat: request.repeat!,
    customRepeatDays: request.repeat === RepeatType.CUSTOM ? request.customRepeatDays || [] : [],
    customRepeatInterval: request.repeat === RepeatType.CUSTOM ? request.customRepeatInterval || 1 : 1,
    isActive: true
  });

  const createdSeries = await this.recurringTaskSeriesRepository.create(series);

  // Update the existing task to link to the series
  const updatedTask = await this.taskRepository.update(task.id, {
    recurringTaskSeriesId: createdSeries.id
  });

  console.log(`✅ Converted task ${task.id} to recurring series ${createdSeries.id}`);

  return {
    task: updatedTask,
    series: createdSeries,
    conversion: {
      from: 'one_time',
      to: 'recurring',
      operation: `Converted to ${request.repeat} recurring pattern${endDate ? ' with end date' : ''}`
    }
  };
}

  // ✅ SIMPLIFIED: Recurring conversion handling
  private async handleRecurringConversion(
    task: TaskEntity,
    request: UpdateTaskRequest,
    userTimezone: string
  ): Promise<{
    task: TaskEntity;
    series?: RecurringTaskSeriesEntity;
    conversion?: {
      from: 'one_time' | 'recurring';
      to: 'one_time' | 'recurring';
      operation: string;
    };
  }> {
    const currentlyRecurring = !!task.recurringTaskSeriesId;
    const wantsRecurring = request.repeat && request.repeat !== RepeatType.NO_REPEAT;
    const wantsOneTime = request.repeat === RepeatType.NO_REPEAT;

    if (!currentlyRecurring && wantsRecurring) {
      return await this.convertToRecurring(task, request, userTimezone);
    }

    if (currentlyRecurring && wantsOneTime) {
      return await this.convertToOneTime(task);
    }

    if (currentlyRecurring && wantsRecurring) {
      return await this.updateRecurringPattern(task, request, userTimezone);
    }

    return { task };
  }

  // ✅ Convert to one-time
  private async convertToOneTime(
    task: TaskEntity
  ): Promise<{
    task: TaskEntity;
    conversion: { from: 'recurring'; to: 'one_time'; operation: string };
  }> {
    if (!task.recurringTaskSeriesId) {
      throw new Error("Task is already a one-time task");
    }

    console.log(`🔄 Converting recurring task ${task.id} to one-time`);

    const seriesId = task.recurringTaskSeriesId;

    // Check if this is the only task in the series
    const seriesTasks = await this.taskRepository.findByRecurringTaskSeries(seriesId);
    
    let operation = "";
    if (seriesTasks.length === 1) {
      // This is the only task in the series, so we can safely delete the series
      await this.recurringTaskSeriesRepository.delete(seriesId);
      operation = "Converted to one-time (series deleted as it had only one task)";
      console.log(`🗑️ Deleted series ${seriesId} as it had only one task`);
    } else {
      // Multiple tasks in series - just remove this task from the series
      operation = `Converted to one-time (removed from series with ${seriesTasks.length - 1} remaining tasks)`;
      console.log(`📝 Removing task ${task.id} from series ${seriesId} (${seriesTasks.length - 1} tasks remaining)`);
    }

    // Update the task to remove series link
    const updatedTask = await this.taskRepository.update(task.id, {
      recurringTaskSeriesId: undefined
    });

    console.log(`✅ Converted task ${task.id} to one-time task`);

    return {
      task: updatedTask,
      conversion: {
        from: 'recurring',
        to: 'one_time',
        operation
      }
    };
  }

  // ✅ Update recurring pattern
  private async updateRecurringPattern(
    task: TaskEntity,
    request: UpdateTaskRequest,
    userTimezone: string
  ): Promise<{
    task: TaskEntity;
    series: RecurringTaskSeriesEntity;
    conversion: { from: 'recurring'; to: 'recurring'; operation: string };
  }> {
    if (!task.recurringTaskSeriesId) {
      throw new Error("Task is not part of a recurring series");
    }

    // Validate custom repeat if needed
    if (request.repeat === RepeatType.CUSTOM) {
      if (!request.customRepeatDays || request.customRepeatDays.length === 0) {
        throw new Error("Custom repeat days are required when repeat type is CUSTOM");
      }
    }

    // ✅ FIXED: Validate endDate with timezone
    let endDate: Date | undefined | null = undefined;
    if (request.endDate !== undefined) {
      if (request.endDate) {
        const endDateUTC = TimezoneUtils.dateStringToUTC(request.endDate, userTimezone);
        const endDateInUserTz = moment.tz(request.endDate, "YYYY-MM-DD", userTimezone);
        
        if (!endDateInUserTz.isValid()) {
          throw new Error("Invalid end date format. Use YYYY-MM-DD format");
        }
        
        // ✅ FIXED: Compare dates properly without timezone shift
        const taskDateDisplay = TimezoneUtils.displayDateInUserTimezone(task.date, userTimezone);
        const endDateDisplay = TimezoneUtils.displayDateInUserTimezone(endDateUTC, userTimezone);
        
        if (moment(endDateDisplay).isSameOrBefore(moment(taskDateDisplay), 'day')) {
          throw new Error("End date must be after task date");
        }
        
        endDate = endDateUTC;
      } else {
        // Remove end date
        endDate = null;
      }
    }

    console.log(`🔄 Updating recurring pattern for series ${task.recurringTaskSeriesId}`);

    const updateData: Partial<RecurringTaskSeriesEntity> = {};
    
    if (request.repeat) {
      updateData.repeat = request.repeat;
      updateData.customRepeatDays = request.repeat === RepeatType.CUSTOM ? request.customRepeatDays || [] : [];
      updateData.customRepeatInterval = request.repeat === RepeatType.CUSTOM ? request.customRepeatInterval || 1 : 1;
    }
    
    if (endDate !== undefined) {
      updateData.endDate = endDate as Date | null | undefined;
    }

    // Update the series pattern
    const updatedSeries = await this.recurringTaskSeriesRepository.update(
      task.recurringTaskSeriesId,
      updateData
    );

    // Get the updated task (no changes needed to the task itself)
    const updatedTask = await this.taskRepository.findById(task.id);

    console.log(`✅ Updated recurring pattern for series ${task.recurringTaskSeriesId}`);

    let operationParts = [];
    if (request.repeat) operationParts.push(`pattern to ${request.repeat}`);
    if (request.endDate !== undefined) {
      operationParts.push(request.endDate ? 'with end date' : '(removed end date)');
    }

    return {
      task: updatedTask!,
      series: updatedSeries,
      conversion: {
        from: 'recurring',
        to: 'recurring',
        operation: `Updated recurring ${operationParts.join(' ')}`
      }
    };
  }

  // ✅ Pattern violation check
  private async checkPatternViolation(
    task: TaskEntity,
    newDate: moment.Moment // This is already in user's timezone
  ): Promise<boolean> {
    if (!task.recurringTaskSeriesId) return false;

    const series = await this.recurringTaskSeriesRepository.findById(task.recurringTaskSeriesId);
    if (!series) return false;

    const dayOfWeek = newDate.day(); // 0=Sunday, 6=Saturday

    switch (series.repeat) {
      case RepeatType.WEEKDAYS:
        return dayOfWeek === 0 || dayOfWeek === 6; // Weekend violation

      case RepeatType.WEEKLY:
        const originalStartDay = moment.utc(series.startDate).day();
        return dayOfWeek !== originalStartDay; // Wrong day of week

      case RepeatType.MONTHLY:
        const originalStartDate = moment.utc(series.startDate);
        const originalDay = originalStartDate.date();
        const newDay = newDate.date();
        
        // For month-end dates, allow rescheduling to any month-end
        if (originalDay >= originalStartDate.daysInMonth()) {
          return newDay !== newDate.daysInMonth(); // Must be last day of month
        }
        
        // For regular dates, must match the day of month (or be last day if month doesn't have enough days)
        const targetDay = Math.min(originalDay, newDate.daysInMonth());
        return newDay !== targetDay;

      case RepeatType.YEARLY:
        const originalYearlyDate = moment.utc(series.startDate);
        const originalMonth = originalYearlyDate.month();
        const originalYearlyDay = originalYearlyDate.date();
        
        // Must be same month
        if (newDate.month() !== originalMonth) {
          return true;
        }
        
        // Handle Feb 29 leap year case
        if (originalMonth === 1 && originalYearlyDay === 29) {
          if (newDate.isLeapYear()) {
            return newDate.date() !== 29; // Must be Feb 29 in leap year
          } else {
            return newDate.date() !== 28; // Must be Feb 28 in non-leap year
          }
        }
        
        // For all other dates, must match exactly
        return newDate.date() !== originalYearlyDay;

      case RepeatType.CUSTOM:
        const allowedDays = series.customRepeatDays.map(day => parseInt(day));
        return !allowedDays.includes(dayOfWeek); // Not in allowed days

      case RepeatType.DAILY:
        return false; // Daily can be moved to any day

      default:
        return false;
    }
  }

  // ✅ Generate helpful error messages
  private generatePatternViolationError(series: RecurringTaskSeriesEntity | null, newDate: moment.Moment): string {
    if (!series) return "Cannot reschedule recurring task";

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayOfWeek = newDate.day();

    switch (series.repeat) {
      case RepeatType.WEEKDAYS:
        return `Cannot reschedule WEEKDAYS task to ${dayNames[dayOfWeek]}. WEEKDAYS tasks can only be scheduled Monday-Friday.`;

      case RepeatType.WEEKLY:
        const originalStartDay = moment.utc(series.startDate).day();
        return `Cannot reschedule WEEKLY task to ${dayNames[dayOfWeek]}. This series repeats on ${dayNames[originalStartDay]}s.`;

      case RepeatType.MONTHLY:
        const originalDate = moment.utc(series.startDate);
        const originalDay = originalDate.date();
        const newDay = newDate.date();
        
        if (originalDay >= originalDate.daysInMonth()) {
          return `Cannot reschedule MONTHLY task to day ${newDay}. This series repeats on the last day of each month.`;
        } else {
          const targetDay = Math.min(originalDay, newDate.daysInMonth());
          return `Cannot reschedule MONTHLY task to day ${newDay}. This series repeats on day ${originalDay} of each month (or day ${targetDay} when month has fewer days).`;
        }

      case RepeatType.YEARLY:
        const originalYearlyDate = moment.utc(series.startDate);
        const originalMonth = originalYearlyDate.month();
        const originalYearlyDay = originalYearlyDate.date();
        const expectedMonth = moment().month(originalMonth).format('MMMM');
        
        if (newDate.month() !== originalMonth) {
          return `Cannot reschedule YEARLY task to ${newDate.format('MMMM Do')}. This series repeats on ${originalYearlyDate.format('MMMM Do')} each year.`;
        }
        
        if (originalMonth === 1 && originalYearlyDay === 29) {
          if (newDate.isLeapYear()) {
            return `Cannot reschedule YEARLY task to ${newDate.format('MMMM Do')}. This series repeats on February 29th in leap years.`;
          } else {
            return `Cannot reschedule YEARLY task to ${newDate.format('MMMM Do')}. This series repeats on February 28th in non-leap years (originally Feb 29th).`;
          }
        }
        
        return `Cannot reschedule YEARLY task to ${newDate.format('MMMM Do')}. This series repeats on ${originalYearlyDate.format('MMMM Do')} each year.`;

      case RepeatType.CUSTOM:
        const allowedDays = series.customRepeatDays.map(day => parseInt(day));
        const allowedDayNames = allowedDays.map(day => dayNames[day]).join(', ');
        return `Cannot reschedule CUSTOM task to ${dayNames[dayOfWeek]}. This series only repeats on: ${allowedDayNames}.`;

      default:
        return `Cannot reschedule ${series.repeat} task to ${dayNames[dayOfWeek]}.`;
    }
  }
}