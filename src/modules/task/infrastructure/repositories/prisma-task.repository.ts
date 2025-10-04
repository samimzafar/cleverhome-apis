// task/infrastructure/repositories/prisma-task.repository.ts
// ✅ CRITICAL FIX: Add endDate to all recurringTaskSeries select statements

import { prisma } from "../../../../config/Prisma/prisma";
import { TaskStatus } from "@prisma/client";
import { TaskEntity } from "../../domain/entities/task.entity";
import { TaskRepository } from "../../domain/repositories/task.repository";
import { UserSelectedSystemEntity } from "../../../system/domain/entities/userSelectedSystem.entity";
import { System } from "../../../system/domain/entities/system.entity";
import { SubSystem } from "../../../system/domain/entities/sub-system.entity";
import { AddressEntity } from "../../../user/domain/entities/address.entity";
import moment from "moment-timezone";

export class TaskRepositoryImpl implements TaskRepository {
  constructor() {}

  // ✅ FIXED: Added endDate to select statement
  private getRecurringTaskSeriesSelect() {
    return {
      select: {
        id: true,
        title: true,
        repeat: true,
        customRepeatDays: true,
        customRepeatInterval: true,
        isActive: true,
        startDate: true,
        endDate: true, // ✅ CRITICAL: This was missing!
      },
    };
  }

  /**
   * ✅ Create task with RecurringTaskSeries support
   */
  async create(task: TaskEntity): Promise<TaskEntity> {
    const createdTask = await prisma.task.create({
      data: {
        userId: task.userId,
        userSelectedSystemId: task.userSelectedSystemId,
        recurringTaskSeriesId: task.recurringTaskSeriesId,
        title: task.title,
        date: task.date,
        status: task.status,
        notificationSent: false,
        reminderSent: false,
      },
      include: {
        userSelectedSystem: {
          include: {
            system: true,
            subSystem: true,
            address: true,
          },
        },
        recurringTaskSeries: this.getRecurringTaskSeriesSelect(),
      },
    });

    return this.mapToEntity(createdTask);
  }

  /**
   * ✅ Find by ID with series info
   */
  async findById(id: string): Promise<TaskEntity | null> {
    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        userSelectedSystem: {
          include: {
            system: true,
            subSystem: true,
            address: true,
          },
        },
        recurringTaskSeries: this.getRecurringTaskSeriesSelect(),
      },
    });

    return task ? this.mapToEntity(task) : null;
  }

  /**
   * ✅ Find by user with series info
   */
  async findByUser(userId: string): Promise<TaskEntity[]> {
    const tasks = await prisma.task.findMany({
      where: { userId },
      include: {
        userSelectedSystem: {
          include: {
            system: true,
            subSystem: true,
            address: true,
          },
        },
        recurringTaskSeries: this.getRecurringTaskSeriesSelect(),
      },
      orderBy: { date: "asc" },
    });

    return tasks.map((task: any) => this.mapToEntity(task));
  }

  /**
   * ✅ Find by user and status with series info
   */
  async findByUserAndStatus(
    userId: string,
    status: TaskStatus
  ): Promise<TaskEntity[]> {
    const tasks = await prisma.task.findMany({
      where: { userId, status },
      include: {
        userSelectedSystem: {
          include: {
            system: true,
            subSystem: true,
            address: true,
          },
        },
        recurringTaskSeries: this.getRecurringTaskSeriesSelect(),
      },
      orderBy: { date: "asc" },
    });

    return tasks.map((task: any) => this.mapToEntity(task));
  }

  /**
   * ✅ Find by user and date with series info
   */
  async findByUserAndDate(userId: string, date: Date): Promise<TaskEntity[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const tasks = await prisma.task.findMany({
      where: {
        userId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: {
        userSelectedSystem: {
          include: {
            system: true,
            subSystem: true,
            address: true,
          },
        },
        recurringTaskSeries: this.getRecurringTaskSeriesSelect(),
      },
      orderBy: { date: "asc" },
    });

    return tasks.map((task: any) => this.mapToEntity(task));
  }

  /**
   * ✅ Find by user selected system with series info
   */
  async findByUserSelectedSystem(
    userSelectedSystemId: string
  ): Promise<TaskEntity[]> {
    const tasks = await prisma.task.findMany({
      where: { userSelectedSystemId },
      include: {
        userSelectedSystem: {
          include: {
            system: true,
            subSystem: true,
            address: true,
          },
        },
        recurringTaskSeries: this.getRecurringTaskSeriesSelect(),
      },
      orderBy: { date: "asc" },
    });

    return tasks.map((task: any) => this.mapToEntity(task));
  }

  /**
   * ✅ Find tasks by recurring task series ID
   */
  async findByRecurringTaskSeries(seriesId: string): Promise<TaskEntity[]> {
    const tasks = await prisma.task.findMany({
      where: { recurringTaskSeriesId: seriesId },
      include: {
        userSelectedSystem: {
          include: {
            system: true,
            subSystem: true,
            address: true,
          },
        },
        recurringTaskSeries: this.getRecurringTaskSeriesSelect(),
      },
      orderBy: { date: "asc" },
    });

    return tasks.map((task: any) => this.mapToEntity(task));
  }

  /**
   * ✅ Check if task exists for specific series and date
   */
  async checkTaskExistsForDate(seriesId: string, date: Date): Promise<boolean> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const existing = await prisma.task.findFirst({
      where: {
        recurringTaskSeriesId: seriesId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });

    return !!existing;
  }

  /**
   * ✅ Get upcoming tasks for a series
   */
  async getUpcomingTasksForSeries(
    seriesId: string,
    limit: number = 5
  ): Promise<TaskEntity[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tasks = await prisma.task.findMany({
      where: {
        recurringTaskSeriesId: seriesId,
        date: { gte: today },
      },
      include: {
        userSelectedSystem: {
          include: {
            system: true,
            subSystem: true,
            address: true,
          },
        },
        recurringTaskSeries: this.getRecurringTaskSeriesSelect(),
      },
      orderBy: { date: "asc" },
      take: limit,
    });

    return tasks.map((task: any) => this.mapToEntity(task));
  }

  /**
   * ✅ Update task
   */
  async update(
    id: string,
    taskUpdate: Partial<TaskEntity>
  ): Promise<TaskEntity> {
    // Remove properties that shouldn't be updated directly in the database
    const {
      id: taskId,
      userSelectedSystem,
      recurringTaskSeries,
      ...updateData
    } = taskUpdate;

    const updatedTask = await prisma.task.update({
      where: { id },
      data: {
        ...updateData,
        updatedAt: new Date(),
      },
      include: {
        userSelectedSystem: {
          include: {
            system: true,
            subSystem: true,
            address: true,
          },
        },
        recurringTaskSeries: this.getRecurringTaskSeriesSelect(),
      },
    });

    return this.mapToEntity(updatedTask);
  }

  /**
   * ✅ Delete task
   */
  async delete(id: string): Promise<void> {
    await prisma.task.delete({
      where: { id },
    });
  }

  /**
   * ✅ Bulk delete tasks for a series
   */
  async deleteTasksForSeries(seriesId: string): Promise<number> {
    const result = await prisma.task.deleteMany({
      where: { recurringTaskSeriesId: seriesId },
    });

    return result.count;
  }

  /**
   * ✅ Get task statistics for a user
   */
  async getTaskStatistics(userId: string): Promise<{
    total: number;
    pending: number;
    completed: number;
    overdue: number;
    recurringTasks: number;
    oneTimeTasks: number;
    overrideTasks: number;
  }> {
    const [statusCounts, recurringCount, oneTimeCount, overrideTasksCount] =
      await Promise.all([
        prisma.task.groupBy({
          by: ["status"],
          where: { userId },
          _count: { status: true },
        }),
        prisma.task.count({
          where: {
            userId,
            recurringTaskSeriesId: { not: null },
          },
        }),
        prisma.task.count({
          where: {
            userId,
            recurringTaskSeriesId: null,
          },
        }),
        prisma.task.count({
          where: {
            userId,
            status: TaskStatus.OVERDUE,
          },
        }),
      ]);

    const stats = {
      total: 0,
      pending: 0,
      completed: 0,
      overdue: 0,
      recurringTasks: recurringCount,
      oneTimeTasks: oneTimeCount,
      overrideTasks: overrideTasksCount,
    };

    statusCounts.forEach(
      (group: { _count: { status: number }; status: any }) => {
        stats.total += group._count.status;
        switch (group.status) {
          case TaskStatus.PENDING:
            stats.pending = group._count.status;
            break;
          case TaskStatus.COMPLETED:
            stats.completed = group._count.status;
            break;
          case TaskStatus.OVERDUE:
            stats.overdue = group._count.status;
            break;
        }
      }
    );

    return stats;
  }

  async findByUserSelectedSystemExcludingSkipped(
    userSelectedSystemId: string
  ): Promise<TaskEntity[]> {
    // Get all tasks for this user selected system
    const allTasks = await this.findByUserSelectedSystem(userSelectedSystemId);
    
    // Filter out tasks that have SKIP overrides
    const tasksWithoutSkips: TaskEntity[] = [];
    
    for (const task of allTasks) {
      if (!task.recurringTaskSeriesId) {
        // One-time task - always include
        tasksWithoutSkips.push(task);
        continue;
      }
      
      // Check if this task has a SKIP override
      const originalDate = task.originalScheduledDate || task.date;
      const hasSkipOverride = await this.checkTaskHasSkipOverride(
        task.recurringTaskSeriesId, 
        originalDate
      );
      
      if (!hasSkipOverride) {
        tasksWithoutSkips.push(task);
      } else {
        console.log(`⏭️ Excluding task ${task.id} - has SKIP override for ${moment.utc(originalDate).format('YYYY-MM-DD')}`);
      }
    }
    
    return tasksWithoutSkips;
  }

  // ✅ HELPER: Check if a task has a SKIP override
  private async checkTaskHasSkipOverride(seriesId: string, originalDate: Date): Promise<boolean> {
    const startOfDay = moment.utc(originalDate).startOf('day').toDate();
    const endOfDay = moment.utc(originalDate).endOf('day').toDate();

    const skipOverride = await prisma.taskOverride.findFirst({
      where: {
        recurringTaskSeriesId: seriesId,
        originalDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
        overrideType: "SKIP"
      }
    });

    return !!skipOverride;
  }

  /**
   * ✅ FIXED: Map database record to entity with series support including endDate
   */
  private mapToEntity(task: any): TaskEntity {
    let userSelectedSystemEntity: UserSelectedSystemEntity | undefined =
      undefined;

    if (task.userSelectedSystem) {
      let systemEntity: System | undefined = undefined;
      if (task.userSelectedSystem.system) {
        systemEntity = new System(
          task.userSelectedSystem.system.id,
          task.userSelectedSystem.system.name,
          task.userSelectedSystem.system.createdAt,
          task.userSelectedSystem.system.updatedAt
        );
      }

      let subSystemEntity: SubSystem | undefined = undefined;
      if (task.userSelectedSystem.subSystem) {
        subSystemEntity = new SubSystem(
          task.userSelectedSystem.subSystem.id,
          task.userSelectedSystem.subSystem.name,
          task.userSelectedSystem.subSystem.systemId,
          task.userSelectedSystem.subSystem.createdAt,
          task.userSelectedSystem.subSystem.updatedAt
        );
      }

      let addressEntity: AddressEntity | undefined = undefined;
      if (task.userSelectedSystem.address) {
        addressEntity = new AddressEntity({
          id: task.userSelectedSystem.address.id,
          userId: task.userSelectedSystem.address.userId,
          label: task.userSelectedSystem.address.label,
          street: task.userSelectedSystem.address.street,
          unit: task.userSelectedSystem.address.unit,
          city: task.userSelectedSystem.address.city,
          postalCode: task.userSelectedSystem.address.postalCode,
          province: task.userSelectedSystem.address.province,
          latitude: task.userSelectedSystem.address.latitude,
          longitude: task.userSelectedSystem.address.longitude,
        });
      }

      userSelectedSystemEntity = new UserSelectedSystemEntity({
        id: task.userSelectedSystem.id,
        userId: task.userSelectedSystem.userId,
        systemId: task.userSelectedSystem.systemId,
        subSystemId: task.userSelectedSystem.subSystemId,
        addressId: task.userSelectedSystem.addressId,
        system: systemEntity,
        subSystem: subSystemEntity,
        address: addressEntity,
        createdAt: task.userSelectedSystem.createdAt,
        updatedAt: task.userSelectedSystem.updatedAt,
      });
    }

    return new TaskEntity({
      id: task.id,
      userId: task.userId,
      userSelectedSystemId: task.userSelectedSystemId,
      recurringTaskSeriesId: task.recurringTaskSeriesId,
      title: task.title,
      date: task.date,
      status: task.status,
      userSelectedSystem: userSelectedSystemEntity,
      // ✅ FIXED: Include endDate in series info mapping
      recurringTaskSeries: task.recurringTaskSeries
        ? {
            id: task.recurringTaskSeries.id,
            title: task.recurringTaskSeries.title,
            repeat: task.recurringTaskSeries.repeat,
            customRepeatDays: task.recurringTaskSeries.customRepeatDays || [],
            customRepeatInterval:
              task.recurringTaskSeries.customRepeatInterval || 1,
            isActive: task.recurringTaskSeries.isActive,
            startDate: task.recurringTaskSeries.startDate,
            endDate: task.recurringTaskSeries.endDate, // ✅ CRITICAL: Now included!
          }
        : undefined,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    });
  }
}