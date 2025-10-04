// task/domain/repositories/recursive-task.repository.ts
import { RecurringTaskSeriesEntity } from "../entities/recurring-task.entity";

export interface RecurringTaskSeriesRepository {
  create(series: RecurringTaskSeriesEntity): Promise<RecurringTaskSeriesEntity>;
  findById(id: string): Promise<RecurringTaskSeriesEntity | null>;
  findByUser(userId: string): Promise<RecurringTaskSeriesEntity[]>;
  findActiveByUser(userId: string): Promise<RecurringTaskSeriesEntity[]>;
  update(id: string, series: Partial<RecurringTaskSeriesEntity>): Promise<RecurringTaskSeriesEntity>;
  delete(id: string): Promise<void>;
  findAllActive(): Promise<RecurringTaskSeriesEntity[]>;
  findExpiringSoon(days?: number): Promise<RecurringTaskSeriesEntity[]>; // ✅ NEW
}
