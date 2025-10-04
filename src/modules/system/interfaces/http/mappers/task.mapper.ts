// ✅ UPDATED: Enhanced TaskMapper with override information and endDate fix
import { z } from "zod";
import { TaskEntity } from "../../../../task/domain/entities/task.entity";
import { TaskFilterMetadataDto } from "../dtos/user-selected-system.dto";

export class TaskMapper {
  static toDto(task: TaskEntity): any {
    return {
      id: task.id,
      title: task.title,
      date: task.date instanceof Date ? task.date.toISOString() : task.date,
      status: task.status,
      userSelectedSystemId: task.userSelectedSystemId,
      system: task.userSelectedSystem?.system?.name,
      subSystem: task.userSelectedSystem?.subSystem?.name,
      
      // ✅ NEW: Override information
      isOverride: task.isOverride || false,
      originalScheduledDate: task.originalScheduledDate 
        ? (task.originalScheduledDate instanceof Date 
            ? task.originalScheduledDate.toISOString() 
            : task.originalScheduledDate)
        : null,
      
      // Recurring task information
      isRecurring: !!task.recurringTaskSeriesId, // Boolean flag to indicate if task is part of a recurring series
      recurringTaskSeriesId: task.recurringTaskSeriesId,
      
      // ✅ FIXED: Recurring series details with proper endDate handling
      repeat: task.recurringTaskSeries?.repeat || 'NO_REPEAT',
      customRepeatDays: task.recurringTaskSeries?.customRepeatDays || [],
      customRepeatInterval: task.recurringTaskSeries?.customRepeatInterval || 1,
      startDate: this.formatDate(task.recurringTaskSeries?.startDate),
      // ✅ CRITICAL FIX: Now endDate is available in TaskEntity interface
      endDate: this.formatDate(task.recurringTaskSeries?.endDate),
      
      // ✅ NEW: Override status indicators
      hasOverride: this.hasOverride(task),
      overrideInfo: this.getOverrideInfo(task),
      
      // Standard timestamps
      createdAt: this.formatDate(task.createdAt),
      updatedAt: this.formatDate(task.updatedAt)
    };
  }

  /**
   * ✅ NEW: Check if task has override information
   */
  private static hasOverride(task: TaskEntity): boolean {
    return task.isOverride || !!task.originalScheduledDate;
  }

  /**
   * ✅ NEW: Get override information summary
   */
  private static getOverrideInfo(task: TaskEntity): any {
    if (!this.hasOverride(task)) {
      return null;
    }

    return {
      type: task.isOverride ? 'RESCHEDULE' : 'UNKNOWN',
      originalDate: task.originalScheduledDate 
        ? this.formatDate(task.originalScheduledDate)
        : null,
      currentDate: this.formatDate(task.date),
      isRescheduled: !!task.originalScheduledDate && task.isOverride
    };
  }

  /**
   * ✅ IMPROVED: Enhanced formatDate method with better null handling
   */
  private static formatDate(date: Date | string | null | undefined): string | null {
    // Handle explicit null
    if (date === null) {
      return null;
    }
    
    // Handle undefined
    if (date === undefined) {
      return null;
    }
    
    // Handle empty string
    if (date === '') {
      return null;
    }

    try {
      if (date instanceof Date) {
        return date.toISOString();
      }

      // If it's a string, try to parse it
      const parsedDate = new Date(date);
      
      // Check if the parsed date is valid
      if (isNaN(parsedDate.getTime())) {
        console.warn('Invalid date format received:', date);
        return null;
      }
      
      return parsedDate.toISOString();
    } catch (error) {
      console.warn('Error formatting date:', date, error);
      return null;
    }
  }

  /**
   * ✅ NEW: Create filter metadata for response
   */
  static createFilterMetadata(
    status: string, 
    totalTasks: number, 
    excludeSkippedTasks: boolean
  ): TaskFilterMetadataDto {
    return {
      status: status || 'PENDING',
      totalTasks,
      excludeSkippedTasks,
      note: excludeSkippedTasks 
        ? 'Tasks with SKIP overrides are excluded from results'
        : 'All tasks included (including those with SKIP overrides)'
    };
  }

  /**
   * ✅ NEW: Map array of tasks to DTOs with filtering info
   */
  static toDtoArray(
    tasks: TaskEntity[], 
    filterStatus?: string, 
    excludeSkippedTasks: boolean = true
  ): {
    tasks: any[];
    metadata: TaskFilterMetadataDto;
  } {
    const mappedTasks = tasks.map(task => this.toDto(task));
    const metadata = this.createFilterMetadata(
      filterStatus || 'PENDING', 
      mappedTasks.length, 
      excludeSkippedTasks
    );

    return {
      tasks: mappedTasks,
      metadata
    };
  }
}

// ✅ NEW: Validation schemas for override-related operations
export const taskOverrideQuerySchema = z.object({
  includeSkipped: z.boolean().optional().default(false),
  overrideType: z.enum(['RESCHEDULE', 'SKIP', 'CUSTOM']).optional(),
  dateRange: z.object({
    start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
  }).optional()
});

// ✅ NEW: Response interfaces for override information
export interface TaskOverrideInfoDto {
  type: 'RESCHEDULE' | 'SKIP' | 'CUSTOM' | 'UNKNOWN';
  originalDate: string | null;
  currentDate: string;
  isRescheduled: boolean;
}

export interface EnhancedTaskDto {
  // Standard task fields
  id: string;
  title: string;
  date: string;
  status: string;
  userSelectedSystemId?: string;
  system?: string;
  subSystem?: string;
  
  // Override fields
  isOverride: boolean;
  originalScheduledDate: string | null;
  hasOverride: boolean;
  overrideInfo: TaskOverrideInfoDto | null;
  
  // Recurring fields
  isRecurring: boolean;
  recurringTaskSeriesId?: string;
  repeat: string;
  customRepeatDays: string[];
  customRepeatInterval: number;
  startDate: string | null;
  endDate: string | null;
  
  // Timestamps
  createdAt: string | null;
  updatedAt: string | null;
}