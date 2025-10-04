import { TaskRepository } from "../../../task/domain/repositories/task.repository";
import { ShoppingListItemEntity } from "../../domain/entity/shopping-list.entity";
import { ShoppingListItemRepository } from "../../domain/repository/shopping-list.repository";

// Get Shopping Items Use Case
interface GetShoppingItemsRequest {
  taskId: string;
  userId: string;
}

export class GetShoppingItemsUseCase {
  constructor(
    private shoppingListRepository: ShoppingListItemRepository,
    private taskRepository: TaskRepository
  ) {}

  async execute(request: GetShoppingItemsRequest): Promise<ShoppingListItemEntity[]> {
    // Validate task exists and belongs to user
    const task = await this.taskRepository.findById(request.taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    if (task.userId !== request.userId) {
      throw new Error('Unauthorized access to task');
    }

    // Get items based on task type
    if (task.recurringTaskSeriesId) {
      // Recurring task - get all items for the series
      const items = await this.shoppingListRepository.findByRecurringTaskSeries(task.recurringTaskSeriesId);
      console.log(`🛒 Retrieved ${items.length} shopping items for recurring series`);
      return items;
    } else {
      // One-time task - get items for this specific task
      const items = await this.shoppingListRepository.findByTask(task.id);
      console.log(`🛒 Retrieved ${items.length} shopping items for one-time task`);
      return items;
    }
  }
}
