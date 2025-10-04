import { TaskRepository } from "../../../task/domain/repositories/task.repository";
import { ShoppingListItemEntity } from "../../domain/entity/shopping-list.entity";
import { ShoppingListItemRepository } from "../../domain/repository/shopping-list.repository";

interface BulkUpdateShoppingItemsRequest {
  taskId: string;
  userId: string;
  items: string[];
}

interface BulkUpdateShoppingItemsResponse {
  items: ShoppingListItemEntity[];
  summary: {
    totalItems: number;
    deletedCount: number;
    createdCount: number;
    linkedTo: 'recurring_series' | 'one_time_task';
  };
}

export class BulkUpdateShoppingItemsUseCase {
  constructor(
    private shoppingListRepository: ShoppingListItemRepository,
    private taskRepository: TaskRepository
  ) {}

  async execute(request: BulkUpdateShoppingItemsRequest): Promise<BulkUpdateShoppingItemsResponse> {
    // Validate task exists and belongs to user
    const task = await this.taskRepository.findById(request.taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    if (task.userId !== request.userId) {
      throw new Error('Unauthorized access to task');
    }

    // Validate and clean item names
    const cleanItems = this.validateAndCleanItems(request.items);

    // Determine what type of task this is (recurring or one-time)
    const isRecurringTask = !!task.recurringTaskSeriesId;
    
    // Delete existing items based on task type
    let deletedCount = 0;
    if (isRecurringTask) {
      // For recurring tasks, delete all items linked to the series
      deletedCount = await this.shoppingListRepository.deleteByRecurringTaskSeries(task.recurringTaskSeriesId!);
      console.log(`🛒 Deleted ${deletedCount} existing items from recurring series: ${task.recurringTaskSeriesId}`);
    } else {
      // For one-time tasks, delete all items linked to this specific task
      deletedCount = await this.shoppingListRepository.deleteByTask(task.id);
      console.log(`🛒 Deleted ${deletedCount} existing items from one-time task: ${task.id}`);
    }

    // Create new items
    const createdItems: ShoppingListItemEntity[] = [];
    
    for (const itemName of cleanItems) {
      try {
        const item = new ShoppingListItemEntity({
          recurringTaskSeriesId: task.recurringTaskSeriesId, // Will be undefined for one-time tasks
          taskId: task.recurringTaskSeriesId ? undefined : task.id, // Only set for one-time tasks
          userId: request.userId,
          name: itemName
        });

        const createdItem = await this.shoppingListRepository.create(item);
        createdItems.push(createdItem);
      } catch (error) {
        console.error(`🛒 Failed to create item "${itemName}":`, error);
        // Continue with other items even if one fails
      }
    }

    const linkedTo = isRecurringTask ? 'recurring_series' : 'one_time_task';
    
    console.log(`🛒 Bulk update completed for ${linkedTo}: ${createdItems.length} items created, ${deletedCount} items deleted`);

    return {
      items: createdItems,
      summary: {
        totalItems: createdItems.length,
        deletedCount,
        createdCount: createdItems.length,
        linkedTo
      }
    };
  }

  private validateAndCleanItems(items: string[]): string[] {
    if (!Array.isArray(items)) {
      throw new Error('Items must be an array');
    }

    if (items.length === 0) {
      return []; // Allow empty arrays (will clear the shopping list)
    }

    if (items.length > 50) {
      throw new Error('Too many items (max 50 items per bulk update)');
    }

    const cleanItems: string[] = [];
    const seenItems = new Set<string>();

    for (const item of items) {
      if (typeof item !== 'string') {
        throw new Error('All items must be strings');
      } 

      const cleanItem = item.trim();
      
      if (cleanItem.length === 0) {
        continue; // Skip empty strings
      }

      if (cleanItem.length > 100) {
        throw new Error(`Item name too long (max 100 characters): "${cleanItem.substring(0, 50)}..."`);
      }

      // Remove duplicates (case-insensitive)
      const lowerItem = cleanItem.toLowerCase();
      if (seenItems.has(lowerItem)) {
        continue; // Skip duplicates
      }

      seenItems.add(lowerItem);
      cleanItems.push(cleanItem);
    }

    return cleanItems;
  }
}