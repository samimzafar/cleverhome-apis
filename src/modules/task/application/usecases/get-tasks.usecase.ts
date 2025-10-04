// task/application/get-tasks.usecase.ts
import { TaskStatus } from '@prisma/client';
import { TaskEntity } from '../../domain/entities/task.entity';
import { TaskRepository } from '../../domain/repositories/task.repository';
import moment from 'moment-timezone';

interface GetTasksRequest {
  userId: string;
  status?: TaskStatus;
  userSelectedSystemId?: string;
  // ✅ REMOVED: date and sortOrder parameters (not used in routes)
}

export interface TaskWithTimeRemaining extends TaskEntity {
  remainingTimeDays?: number;
  remainingTimeText?: string;
  isTomorrow?: boolean;
  isToday?: boolean;
  isPast?: boolean;
  isRecurring?: boolean;
}

export class GetTasksUseCase {
  constructor(private taskRepository: TaskRepository) {}

  async execute(request: GetTasksRequest): Promise<TaskWithTimeRemaining[]> {
    let tasks: TaskEntity[] = [];
    
    // ✅ SIMPLIFIED: Only support status and system filtering (matching routes)
    if (request.status && request.userSelectedSystemId) {
      // Filter by both status and system
      const systemTasks = await this.taskRepository.findByUserSelectedSystem(request.userSelectedSystemId);
      tasks = systemTasks.filter(task => 
        task.userId === request.userId && task.status === request.status
      );
    } else if (request.status) {
      // Filter by status only
      tasks = await this.taskRepository.findByUserAndStatus(request.userId, request.status);
    } else if (request.userSelectedSystemId) {
      // Filter by system only
      const systemTasks = await this.taskRepository.findByUserSelectedSystem(request.userSelectedSystemId);
      tasks = systemTasks.filter(task => task.userId === request.userId);
    } else {
      // Get all user tasks
      tasks = await this.taskRepository.findByUser(request.userId);
    }
    
    const today = moment().startOf('day');
    
    const tasksWithRemaining = tasks.map(task => {
      const taskDate = moment(task.date).startOf('day');
      const diffDays = taskDate.diff(today, 'days');
      
      const isToday = taskDate.isSame(today, 'day');
      const isTomorrow = taskDate.isSame(today.clone().add(1, 'day'), 'day');
      const isPast = diffDays < 0;
      
      // ✅ ENHANCED: Better remaining time text formatting
      let remainingTimeText = '';
      if (isPast) {
        const daysPast = Math.abs(diffDays);
        if (daysPast === 1) {
          remainingTimeText = '1 day overdue';
        } else {
          remainingTimeText = `${daysPast} days overdue`;
        }
      } else if (isToday) {
        remainingTimeText = 'Due today';
      } else if (isTomorrow) {
        remainingTimeText = 'Due tomorrow';
      } else if (diffDays <= 7) {
        if (diffDays === 1) {
          remainingTimeText = '1 day remaining';
        } else {
          remainingTimeText = `${diffDays} days remaining`;
        }
      } else {
        const weeks = Math.floor(diffDays / 7);
        const remainingDays = diffDays % 7;
        
        if (remainingDays === 0) {
          if (weeks === 1) {
            remainingTimeText = '1 week remaining';
          } else {
            remainingTimeText = `${weeks} weeks remaining`;
          }
        } else {
          const weeksText = weeks === 1 ? '1 week' : `${weeks} weeks`;
          const daysText = remainingDays === 1 ? '1 day' : `${remainingDays} days`;
          remainingTimeText = `${weeksText} ${daysText} remaining`;
        }
      }
      
      return {
        ...task, // Spread all task properties including recurringTaskSeriesId
        remainingTimeDays: isPast ? 0 : diffDays,
        remainingTimeText,
        isToday,
        isTomorrow,
        isPast,
        isRecurring: !!task.recurringTaskSeriesId
      } as TaskWithTimeRemaining;
    });
    
    // ✅ SIMPLIFIED: Always sort by date ascending (most logical for task management)
    const sortedTasks = tasksWithRemaining.sort((a, b) => {
      const dateA = moment(a.date);
      const dateB = moment(b.date);
      return dateA.valueOf() - dateB.valueOf();
    });
    
    return sortedTasks;
  }
}