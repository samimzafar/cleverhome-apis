// task/application/delete-task.usecase.ts (FIXED)

import { TaskEntity } from '../../domain/entities/task.entity';
import { TaskOverrideEntity, OverrideType } from '../../domain/entities/task-override.entity';
import { TaskRepository } from '../../domain/repositories/task.repository';
import { RecurringTaskSeriesRepository } from '../../domain/repositories/recursive-task.repository';
import { TaskOverrideRepository } from '../../domain/repositories/task-override.repository';
import moment from 'moment-timezone';

interface DeleteTaskRequest {
  taskId: string;
  userId: string;
  deleteType: 'single' | 'this_and_future';
}

interface DeleteTaskResponse {
  message: string;
  override?: TaskOverrideEntity; // Return skip override for recurring tasks
  skipApplied?: boolean; // Indicate if skip was applied
}

export class DeleteTaskUseCase {
  constructor(
    private taskRepository: TaskRepository,
    private recurringTaskSeriesRepository: RecurringTaskSeriesRepository,
    private taskOverrideRepository: TaskOverrideRepository
  ) {}

  async execute(request: DeleteTaskRequest): Promise<DeleteTaskResponse> {
    const task = await this.taskRepository.findById(request.taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    if (task.userId !== request.userId) {
      throw new Error('Task does not belong to the current user');
    }

    if (request.deleteType === 'single') {
      return await this.deleteSingle(task);
    }

    if (request.deleteType === 'this_and_future') {
      return await this.deleteThisAndFuture(task);
    }

    throw new Error('Invalid delete type. Use "single" or "this_and_future"');
  }

  // ✅ FIXED: Delete single - creates or updates SKIP override for recurring tasks
  private async deleteSingle(task: TaskEntity): Promise<DeleteTaskResponse> {
    if (!task.recurringTaskSeriesId) {
      // One-time task - delete it completely
      await this.taskRepository.delete(task.id);
      console.log(`✅ Deleted one-time task: ${task.id}`);
      return { message: 'Task deleted successfully' };
    }

    // ✅ FIXED: Check if override already exists for this date
    const originalDate = task.originalScheduledDate || task.date;
    const existingOverride = await this.taskOverrideRepository.findBySeriesAndDate(
      task.recurringTaskSeriesId,
      originalDate
    );

    let createdOverride: TaskOverrideEntity;

    if (existingOverride) {
      // Update existing override to SKIP
      console.log(`🔄 Updating existing override to SKIP for recurring task occurrence: ${moment.utc(originalDate).format('YYYY-MM-DD')}`);
      
      createdOverride = await this.taskOverrideRepository.update(existingOverride.id, {
        overrideDate: null, // null means SKIP
        overrideType: OverrideType.SKIP,
        overrideTitle: null
      });
      
      console.log(`✅ Updated existing override to SKIP for task ${task.id}`);
    } else {
      // Create new SKIP override
      console.log(`🔄 Creating SKIP override for recurring task occurrence: ${moment.utc(originalDate).format('YYYY-MM-DD')}`);
      
      const skipOverride = new TaskOverrideEntity({
        recurringTaskSeriesId: task.recurringTaskSeriesId,
        originalDate: originalDate,
        overrideDate: null, // null means SKIP
        overrideType: OverrideType.SKIP
      });

      createdOverride = await this.taskOverrideRepository.create(skipOverride);
      console.log(`✅ Created new SKIP override for task ${task.id}`);
    }

    // ✅ DO NOT DELETE TASK - just mark it as skipped via override
    // Update the task to mark it as an override and preserve original date
    await this.taskRepository.update(task.id, {
      isOverride: true,
      originalScheduledDate: task.originalScheduledDate || task.date
    });
    
    // The task remains in the database for audit trail
    console.log(`📋 Task ${task.id} marked as override and remains in database for audit trail`);
    
    return { 
      message: 'Task occurrence skipped (task preserved for audit trail)',
      override: createdOverride,
      skipApplied: true
    };
  }

  // ✅ Delete this and future occurrences, deactivate series
  private async deleteThisAndFuture(task: TaskEntity): Promise<DeleteTaskResponse> {
    if (!task.recurringTaskSeriesId) {
      // Single task - same as 'single'
      await this.taskRepository.delete(task.id);
      console.log(`✅ Deleted single task: ${task.id}`);
      return { message: 'Task deleted successfully' };
    }

    const seriesId = task.recurringTaskSeriesId;
    
    // 1. Delete current occurrence
    await this.taskRepository.delete(task.id);
    console.log(`✅ Deleted current task: ${task.id}`);
    
    // 2. Delete all future occurrences (preserve past tasks)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const futureTasks = await this.taskRepository.findByRecurringTaskSeries(seriesId);
    let deletedFutureCount = 0;
    
    for (const futureTask of futureTasks) {
      if (futureTask.date >= today && futureTask.id !== task.id) {
        await this.taskRepository.delete(futureTask.id);
        deletedFutureCount++;
      }
    }
    
    // 3. Deactivate the series
    await this.recurringTaskSeriesRepository.update(seriesId, { 
      isActive: false 
    });
    
    console.log(`✅ Deleted ${deletedFutureCount} future tasks and deactivated series: ${seriesId}`);
    console.log(`📊 Past tasks preserved for historical records`);
    
    return { message: 'Current and future occurrences stopped (past tasks preserved)' };
  }
}