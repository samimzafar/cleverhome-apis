// ===== SHOPPING LIST REPOSITORY IMPLEMENTATION =====
import { prisma } from "../../../../config/Prisma/prisma";
import { ShoppingListItemEntity } from "../../domain/entity/shopping-list.entity";
import { ShoppingListItemRepository } from "../../domain/repository/shopping-list.repository";

export class ShoppingListItemRepositoryImpl implements ShoppingListItemRepository {
  
  async create(item: ShoppingListItemEntity): Promise<ShoppingListItemEntity> {
    try {
      const created = await prisma.shoppingListItem.create({
        data: {
          recurringTaskSeriesId: item.recurringTaskSeriesId || null,
          taskId: item.taskId || null,
          userId: item.userId,
          name: item.name
        }
      });

      return this.mapToEntity(created);
    } catch (error) {
      console.error('Error creating shopping list item:', error);
      throw new Error('Failed to create shopping list item');
    }
  }

  async findById(itemId: string): Promise<ShoppingListItemEntity | null> {
    try {
      const item = await prisma.shoppingListItem.findUnique({
        where: { id: itemId }
      });

      return item ? this.mapToEntity(item) : null;
    } catch (error) {
      console.error('Error finding shopping list item by ID:', error);
      throw new Error('Failed to find shopping list item');
    }
  }

  async findByRecurringTaskSeries(seriesId: string): Promise<ShoppingListItemEntity[]> {
    try {
      const items = await prisma.shoppingListItem.findMany({
        where: { recurringTaskSeriesId: seriesId },
        orderBy: { createdAt: 'asc' }
      });

      return items.map(item => this.mapToEntity(item));
    } catch (error) {
      console.error('Error finding shopping list items by series:', error);
      throw new Error('Failed to find shopping list items for series');
    }
  }

  async findByTask(taskId: string): Promise<ShoppingListItemEntity[]> {
    try {
      const items = await prisma.shoppingListItem.findMany({
        where: { taskId },
        orderBy: { createdAt: 'asc' }
      });

      return items.map(item => this.mapToEntity(item));
    } catch (error) {
      console.error('Error finding shopping list items by task:', error);
      throw new Error('Failed to find shopping list items for task');
    }
  }

  async findByUser(userId: string): Promise<ShoppingListItemEntity[]> {
    try {
      const items = await prisma.shoppingListItem.findMany({
        where: { userId },
        include: {
          recurringTaskSeries: {
            select: { title: true, isActive: true }
          },
          task: {
            select: { title: true, date: true, status: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      return items.map(item => this.mapToEntity(item));
    } catch (error) {
      console.error('Error finding shopping list items by user:', error);
      throw new Error('Failed to find shopping list items for user');
    }
  }

  async update(id: string, updates: Partial<ShoppingListItemEntity>): Promise<ShoppingListItemEntity> {
    try {
      const { id: entityId, createdAt, ...updateData } = updates;
      
      const updated = await prisma.shoppingListItem.update({
        where: { id },
        data: updateData
      });

      return this.mapToEntity(updated);
    } catch (error) {
      console.error('Error updating shopping list item:', error);
      throw new Error('Failed to update shopping list item');
    }
  }

  async delete(itemId: string): Promise<void> {
    try {
      await prisma.shoppingListItem.delete({
        where: { id: itemId }
      });
    } catch (error) {
      console.error('Error deleting shopping list item:', error);
      throw new Error('Failed to delete shopping list item');
    }
  }

  async deleteByRecurringTaskSeries(seriesId: string): Promise<number> {
    try {
      const result = await prisma.shoppingListItem.deleteMany({
        where: { recurringTaskSeriesId: seriesId }
      });
      
      return result.count;
    } catch (error) {
      console.error('Error deleting shopping list items by series:', error);
      throw new Error('Failed to delete shopping list items for series');
    }
  }

  async deleteByTask(taskId: string): Promise<number> {
    try {
      const result = await prisma.shoppingListItem.deleteMany({
        where: { taskId }
      });
      
      return result.count;
    } catch (error) {
      console.error('Error deleting shopping list items by task:', error);
      throw new Error('Failed to delete shopping list items for task');
    }
  }

  private mapToEntity(item: any): ShoppingListItemEntity {
    return new ShoppingListItemEntity({
      id: item.id,
      recurringTaskSeriesId: item.recurringTaskSeriesId,
      taskId: item.taskId,
      userId: item.userId,
      name: item.name,
      createdAt: item.createdAt
    });
  }
}