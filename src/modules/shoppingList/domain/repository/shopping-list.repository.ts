// shopping-list/domain/repositories/shopping-list-item.repository.ts
import { ShoppingListItemEntity } from '../entity/shopping-list.entity';

export interface ShoppingListItemRepository {
  create(item: ShoppingListItemEntity): Promise<ShoppingListItemEntity>;
  findById(itemId: string): Promise<ShoppingListItemEntity | null>;
  findByRecurringTaskSeries(seriesId: string): Promise<ShoppingListItemEntity[]>;
  findByTask(taskId: string): Promise<ShoppingListItemEntity[]>;
  findByUser(userId: string): Promise<ShoppingListItemEntity[]>;
  update(id: string, item: Partial<ShoppingListItemEntity>): Promise<ShoppingListItemEntity>;
  delete(itemId: string): Promise<void>;
  deleteByRecurringTaskSeries(seriesId: string): Promise<number>; // Returns count deleted
  deleteByTask(taskId: string): Promise<number>; // Returns count deleted
}

