import { z } from 'zod';
import { RepeatType, TaskStatus } from '@prisma/client';

export const createTaskSchema = z.object({
  userSelectedSystemId: z.string(),
  title: z.string().min(1, 'Title is required'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  repeat: z.enum([
    RepeatType.NO_REPEAT,
    RepeatType.DAILY,
    RepeatType.WEEKLY,
    RepeatType.WEEKDAYS,
    RepeatType.MONTHLY,
    RepeatType.YEARLY,
    RepeatType.CUSTOM
  ]).default(RepeatType.NO_REPEAT),
  customRepeatDays: z.array(z.enum(['0', '1', '2', '3', '4', '5', '6'])).optional(),
  customRepeatInterval: z.number().int().min(1).optional().default(1),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format').optional()
}).superRefine((data, ctx) => {
  if (data.repeat === RepeatType.CUSTOM) {
    if (!data.customRepeatDays || !Array.isArray(data.customRepeatDays) || data.customRepeatDays.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Custom repeat days are required when repeat type is CUSTOM",
        path: ["customRepeatDays"]
      });
    }
  }
  
  if (data.endDate && data.date) {
    const startDate = new Date(data.date);
    const endDate = new Date(data.endDate);
    if (endDate <= startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End date must be after start date",
        path: ["endDate"]
      });
    }
  }
});

// ✅ UPDATED: Simplified update schema (removed notes/overrideReason)
export const updateTaskSchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
  status: z.enum([
    TaskStatus.PENDING,
    TaskStatus.COMPLETED,
    TaskStatus.OVERDUE
  ]).optional(),
  
  // Recurring conversion fields
  repeat: z.enum([
    RepeatType.NO_REPEAT,
    RepeatType.DAILY,
    RepeatType.WEEKLY,
    RepeatType.WEEKDAYS,
    RepeatType.CUSTOM,
    RepeatType.MONTHLY,
    RepeatType.YEARLY

  ]).optional(),
  customRepeatDays: z.array(z.enum(['0', '1', '2', '3', '4', '5', '6'])).optional(),
  customRepeatInterval: z.number().int().min(1).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format').nullable().optional(),
  
  // Update scope
  updateScope: z.enum(['this_only', 'this_and_future']).optional().default('this_only'),
  allowPastDate: z.boolean().optional(),
  
  // Override support
  allowOverride: z.boolean().optional().default(false),
}).superRefine((data, ctx) => {
  if (data.repeat === RepeatType.CUSTOM) {
    if (!Array.isArray(data.customRepeatDays) || data.customRepeatDays.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Custom repeat days are required when repeat type is CUSTOM",
        path: ["customRepeatDays"]
      });
    }
  }
});

export const deleteTaskSchema = z.object({
  deleteType: z.enum(['single', 'this_and_future']).optional().default('single')
});

export const getTasksQuerySchema = z.object({
  userSelectedSystemId: z.string().optional(),
  status: z.enum([
    TaskStatus.PENDING,
    TaskStatus.COMPLETED,
    TaskStatus.OVERDUE
  ]).optional(),
  includeOverrides: z.boolean().optional().default(true),
  overridesOnly: z.boolean().optional().default(false),
});
