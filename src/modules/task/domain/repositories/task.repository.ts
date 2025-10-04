// task/domain/repositories/task.repository.ts (UPDATED INTERFACE)

import { TaskEntity } from '../entities/task.entity';
import { TaskStatus } from '@prisma/client';

export interface TaskRepository {
  create(task: TaskEntity): Promise<TaskEntity>;
  findById(id: string): Promise<TaskEntity | null>;
  findByUser(userId: string): Promise<TaskEntity[]>;
  findByUserAndStatus(userId: string, status: TaskStatus): Promise<TaskEntity[]>;
  findByUserAndDate(userId: string, date: Date): Promise<TaskEntity[]>;
  findByUserSelectedSystem(userSelectedSystemId: string): Promise<TaskEntity[]>;
  findByRecurringTaskSeries(seriesId: string): Promise<TaskEntity[]>;
  
  // ✅ NEW: Find tasks excluding those with SKIP overrides
  findByUserSelectedSystemExcludingSkipped(userSelectedSystemId: string): Promise<TaskEntity[]>;
  
  checkTaskExistsForDate(seriesId: string, date: Date): Promise<boolean>;
  getUpcomingTasksForSeries(seriesId: string, limit?: number): Promise<TaskEntity[]>;
  update(id: string, task: Partial<TaskEntity>): Promise<TaskEntity>;
  delete(id: string): Promise<void>;
  deleteTasksForSeries(seriesId: string): Promise<number>;
  getTaskStatistics(userId: string): Promise<{
    total: number;
    pending: number;
    completed: number;
    overdue: number;
    recurringTasks: number;
    oneTimeTasks: number;
    overrideTasks: number;
  }>;
}