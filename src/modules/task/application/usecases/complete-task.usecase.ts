// ===== COMPLETE TASK USE CASE =====
import { TaskStatus } from '@prisma/client';
import { TaskEntity } from '../../domain/entities/task.entity';
import { TaskRepository } from '../../domain/repositories/task.repository';
import { taskSchedulerService } from '../../infrastructure/services/task-scheduler.service';

interface CompleteTaskRequest {
  taskId: string;
  userId: string;
}

interface CompleteTaskResponse {
  task: TaskEntity;
  message: string;
}

/**
 * 🎯 Complete Task Use Case
 * 
 * Marks a single task occurrence as COMPLETED:
 * - For recurring tasks: Only completes this specific occurrence + creates next task
 * - For non-recurring tasks: Completes the task
 * - Does not affect the recurring pattern
 */
export class CompleteTaskUseCase {
  constructor(private taskRepository: TaskRepository) {}

  async execute(request: CompleteTaskRequest): Promise<CompleteTaskResponse> {
    // Validate task exists and belongs to user
    const task = await this.taskRepository.findById(request.taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    if (task.userId !== request.userId) {
      throw new Error('Task does not belong to the current user');
    }

    // Check if task is already completed
    if (task.status === TaskStatus.COMPLETED) {
      return {
        task,
        message: 'Task was already completed'
      };
    }

    // ✅ CHANGE: Use scheduler's markTaskComplete for recurring tasks
    if (task.recurringTaskSeriesId) {
      // For recurring tasks, use the scheduler to handle completion + next task creation
      await taskSchedulerService.markTaskComplete(request.taskId);
      
      // Get the updated task
      const updatedTask = await this.taskRepository.findById(request.taskId);
      
      console.log(`✅ Recurring task completed and next task created - ID: ${request.taskId}`);
      
      return {
        task: updatedTask!,
        message: 'Recurring task completed and next task created'
      };
    } else {
      // For non-recurring tasks, just update the status
      const updatedTask = await this.taskRepository.update(request.taskId, {
        status: TaskStatus.COMPLETED
      });

      console.log(`✅ One-time task completed - ID: ${request.taskId}`);

      return {
        task: updatedTask,
        message: 'Task marked as completed'
      };
    }
  }
}