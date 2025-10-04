import { TaskOverrideEntity } from '../entities/task-override.entity';

export interface TaskOverrideRepository {
  create(override: TaskOverrideEntity): Promise<TaskOverrideEntity>;
  findById(id: string): Promise<TaskOverrideEntity | null>;
  findBySeriesId(seriesId: string): Promise<TaskOverrideEntity[]>;
  findBySeriesAndDate(seriesId: string, originalDate: Date): Promise<TaskOverrideEntity | null>;
  findByDateRange(seriesId: string, startDate: Date, endDate: Date): Promise<TaskOverrideEntity[]>;
  findActiveOverridesByDate(date: Date): Promise<TaskOverrideEntity[]>;
  update(id: string, override: Partial<TaskOverrideEntity>): Promise<TaskOverrideEntity>;
  delete(id: string): Promise<void>;
  deleteBySeriesId(seriesId: string): Promise<number>;
  bulkCreate(overrides: TaskOverrideEntity[]): Promise<TaskOverrideEntity[]>;
  checkOverrideExists(seriesId: string, date: Date): Promise<boolean>;
}