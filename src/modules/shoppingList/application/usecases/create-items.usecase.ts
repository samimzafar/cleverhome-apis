// ===== SHOPPING LIST USE CASES =====

import { TaskRepository } from "../../../task/domain/repositories/task.repository";
import { ShoppingListItemEntity } from "../../domain/entity/shopping-list.entity";
import { ShoppingListItemRepository } from "../../domain/repository/shopping-list.repository";

// Create Shopping Item Use Case
interface CreateShoppingItemRequest {
  taskId: string;
  userId: string;
  itemName: string;
}

export class CreateShoppingItemUseCase {
  constructor(
    private shoppingListRepository: ShoppingListItemRepository,
    private taskRepository: TaskRepository
  ) {}

  async execute(request: CreateShoppingItemRequest): Promise<ShoppingListItemEntity> {
    // Validate task exists and belongs to user
    const task = await this.taskRepository.findById(request.taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    if (task.userId !== request.userId) {
      throw new Error('Unauthorized access to task');
    }

    // Determine if this is a recurring task or one-time task
    const item = new ShoppingListItemEntity({
      recurringTaskSeriesId: task.recurringTaskSeriesId, // Will be null for one-time tasks
      taskId: task.recurringTaskSeriesId ? undefined : task.id, // Only set for one-time tasks
      userId: request.userId,
      name: request.itemName
    });

    const createdItem = await this.shoppingListRepository.create(item);

    console.log(`🛒 Created shopping item "${request.itemName}" linked to ${
      createdItem.isForRecurringSeries() ? 'recurring series' : 'one-time task'
    }`);

    return createdItem;
  }
}