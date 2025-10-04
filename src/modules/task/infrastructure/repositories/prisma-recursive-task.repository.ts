// task/infrastructure/repositories/prisma-recurring-task-series.repository.ts

import { RecurringTaskSeriesEntity } from "../../domain/entities/recurring-task.entity";
import { RecurringTaskSeriesRepository } from "../../domain/repositories/recursive-task.repository";
import { prisma } from "../../../../config/Prisma/prisma";
import moment from "moment-timezone";

export class RecurringTaskSeriesRepositoryImpl implements RecurringTaskSeriesRepository {
  async create(series: RecurringTaskSeriesEntity): Promise<RecurringTaskSeriesEntity> {
    const created = await prisma.recurringTaskSeries.create({
      data: {
        userId: series.userId,
        userSelectedSystemId: series.userSelectedSystemId,
        title: series.title,
        startDate: series.startDate,
        endDate: series.endDate, // ✅ NEW
        repeat: series.repeat,
        customRepeatDays: series.customRepeatDays,
        customRepeatInterval: series.customRepeatInterval,
        isActive: series.isActive
      }
    });
    
    return this.mapToEntity(created);
  }

  async findById(id: string): Promise<RecurringTaskSeriesEntity | null> {
    const series = await prisma.recurringTaskSeries.findUnique({
      where: { id }
    });
    
    return series ? this.mapToEntity(series) : null;
  }

  async findByUser(userId: string): Promise<RecurringTaskSeriesEntity[]> {
    const series = await prisma.recurringTaskSeries.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
    
    return series.map((s: any) => this.mapToEntity(s));
  }

  async findActiveByUser(userId: string): Promise<RecurringTaskSeriesEntity[]> {
    const series = await prisma.recurringTaskSeries.findMany({
      where: { userId, isActive: true },
      orderBy: { createdAt: 'desc' }
    });
    
    return series.map((s: any) => this.mapToEntity(s));
  }

  async findAllActive(): Promise<RecurringTaskSeriesEntity[]> {
    const series = await prisma.recurringTaskSeries.findMany({
      where: { isActive: true }
    });
    
    return series.map((s: any) => this.mapToEntity(s));
  }

  async update(id: string, series: Partial<RecurringTaskSeriesEntity>): Promise<RecurringTaskSeriesEntity> {
    const updated = await prisma.recurringTaskSeries.update({
      where: { id },
      data: {
        ...series,
        updatedAt: new Date()
      }
    });
    
    return this.mapToEntity(updated);
  }

  async delete(id: string): Promise<void> {
    await prisma.recurringTaskSeries.delete({
      where: { id }
    });
  }

  // ✅ NEW: Find series expiring soon for notifications
  async findExpiringSoon(days: number = 7): Promise<RecurringTaskSeriesEntity[]> {
    const futureDate = moment().add(days, 'days').startOf('day').toDate();
    const today = moment().startOf('day').toDate();

    const series = await prisma.recurringTaskSeries.findMany({
      where: {
        isActive: true,
        endDate: {
          gte: today,
          lte: futureDate
        }
      }
    });

    return series.map((s: any) => this.mapToEntity(s));
  }

  private mapToEntity(series: any): RecurringTaskSeriesEntity {
    return new RecurringTaskSeriesEntity({
      id: series.id,
      userId: series.userId,
      userSelectedSystemId: series.userSelectedSystemId,
      title: series.title,
      startDate: series.startDate,
      endDate: series.endDate, // ✅ NEW
      repeat: series.repeat,
      customRepeatDays: series.customRepeatDays || [],
      customRepeatInterval: series.customRepeatInterval || 1,
      isActive: series.isActive,
      createdAt: series.createdAt,
      updatedAt: series.updatedAt
    });
  }
}

