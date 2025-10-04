import { ShoppingListItemRepository } from '../../domain/repository/shopping-list.repository';

// Delete Shopping Item Use Case
interface DeleteShoppingItemRequest {
  itemId: string;
  userId: string;
}

export class DeleteShoppingItemUseCase {
  constructor(
    private shoppingListRepository: ShoppingListItemRepository
  ) {}

  async execute(request: DeleteShoppingItemRequest): Promise<void> {
    // Verify the item exists and belongs to this user
    const item = await this.shoppingListRepository.findById(request.itemId);
    if (!item) {
      throw new Error('Shopping list item not found');
    }

    if (item.userId !== request.userId) {
      throw new Error('Unauthorized access to shopping list item');
    }

    // Delete the item
    await this.shoppingListRepository.delete(request.itemId);

    console.log(`🛒 Deleted shopping item "${item.name}" (${
      item.isForRecurringSeries() ? 'from recurring series' : 'from one-time task'
    })`);
  }
}

