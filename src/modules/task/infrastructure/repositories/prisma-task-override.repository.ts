import { prisma } from '../../../../config/Prisma/prisma';
import { TaskOverrideEntity, OverrideType } from '../../domain/entities/task-override.entity';
import { TaskOverrideRepository } from '../../domain/repositories/task-override.repository';
import moment from 'moment-timezone';

export class TaskOverrideRepositoryImpl implements TaskOverrideRepository {
  
  async create(override: TaskOverrideEntity): Promise<TaskOverrideEntity> {
    const created = await prisma.taskOverride.create({
      data: {
        recurringTaskSeriesId: override.recurringTaskSeriesId,
        originalDate: override.originalDate,
        overrideDate: override.overrideDate,
        overrideTitle: override.overrideTitle,
        overrideType: override.overrideType
      }
    });
    
    return this.mapToEntity(created);
  }

  async findById(id: string): Promise<TaskOverrideEntity | null> {
    const override = await prisma.taskOverride.findUnique({
      where: { id }
    });
    
    return override ? this.mapToEntity(override) : null;
  }

  async findBySeriesId(seriesId: string): Promise<TaskOverrideEntity[]> {
    const overrides = await prisma.taskOverride.findMany({
      where: { recurringTaskSeriesId: seriesId },
      orderBy: { originalDate: 'asc' }
    });
    
    return overrides.map(override => this.mapToEntity(override));
  }

  async findBySeriesAndDate(seriesId: string, originalDate: Date): Promise<TaskOverrideEntity | null> {
    const startOfDay = moment.utc(originalDate).startOf('day').toDate();
    const endOfDay = moment.utc(originalDate).endOf('day').toDate();

    const override = await prisma.taskOverride.findFirst({
      where: {
        recurringTaskSeriesId: seriesId,
        originalDate: {
          gte: startOfDay,
          lte: endOfDay
        }
      }
    });
    
    return override ? this.mapToEntity(override) : null;
  }

  async findByDateRange(seriesId: string, startDate: Date, endDate: Date): Promise<TaskOverrideEntity[]> {
    const overrides = await prisma.taskOverride.findMany({
      where: {
        recurringTaskSeriesId: seriesId,
        originalDate: {
          gte: startDate,
          lte: endDate
        }
      },
      orderBy: { originalDate: 'asc' }
    });
    
    return overrides.map(override => this.mapToEntity(override));
  }

  async findActiveOverridesByDate(date: Date): Promise<TaskOverrideEntity[]> {
    const startOfDay = moment.utc(date).startOf('day').toDate();
    const endOfDay = moment.utc(date).endOf('day').toDate();

    const overrides = await prisma.taskOverride.findMany({
      where: {
        OR: [
          {
            // RESCHEDULE/CUSTOM overrides for this date
            overrideDate: {
              gte: startOfDay,
              lte: endOfDay
            },
            overrideType: {
              in: [OverrideType.RESCHEDULE, OverrideType.CUSTOM]
            }
          }
        ],
        recurringTaskSeries: {
          isActive: true
        }
      },
      include: {
        recurringTaskSeries: {
          include: {
            user: { select: { timezone: true } }
          }
        }
      }
    });
    
    return overrides.map(override => this.mapToEntity(override));
  }

  async update(id: string, override: Partial<TaskOverrideEntity>): Promise<TaskOverrideEntity> {
    const updated = await prisma.taskOverride.update({
      where: { id },
      data: {
        ...override,
        updatedAt: new Date()
      }
    });
    
    return this.mapToEntity(updated);
  }

  async delete(id: string): Promise<void> {
    await prisma.taskOverride.delete({
      where: { id }
    });
  }

  async deleteBySeriesId(seriesId: string): Promise<number> {
    const result = await prisma.taskOverride.deleteMany({
      where: { recurringTaskSeriesId: seriesId }
    });
    
    return result.count;
  }

  async bulkCreate(overrides: TaskOverrideEntity[]): Promise<TaskOverrideEntity[]> {
    const data = overrides.map(override => ({
      recurringTaskSeriesId: override.recurringTaskSeriesId,
      originalDate: override.originalDate,
      overrideDate: override.overrideDate,
      overrideTitle: override.overrideTitle,
      overrideType: override.overrideType
    }));

    await prisma.taskOverride.createMany({ 
      data,
      skipDuplicates: true
    });

    // Return the created overrides
    return this.findBySeriesId(overrides[0].recurringTaskSeriesId);
  }

  async checkOverrideExists(seriesId: string, date: Date): Promise<boolean> {
    const startOfDay = moment.utc(date).startOf('day').toDate();
    const endOfDay = moment.utc(date).endOf('day').toDate();

    const override = await prisma.taskOverride.findFirst({
      where: {
        recurringTaskSeriesId: seriesId,
        originalDate: {
          gte: startOfDay,
          lte: endOfDay
        }
      }
    });

    return !!override;
  }

  private mapToEntity(override: any): TaskOverrideEntity {
    return new TaskOverrideEntity({
      id: override.id,
      recurringTaskSeriesId: override.recurringTaskSeriesId,
      originalDate: override.originalDate,
      overrideDate: override.overrideDate,
      overrideTitle: override.overrideTitle,
      overrideType: override.overrideType as OverrideType,
      createdAt: override.createdAt,
      updatedAt: override.updatedAt
    });
  }
}
