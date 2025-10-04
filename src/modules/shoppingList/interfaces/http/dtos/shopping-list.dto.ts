// ===== SHOPPING LIST DTOs =====
import { z } from 'zod';

export const createItemBodySchema = z.object({
  itemName: z.string()
    .min(1, 'Item name is required')
    .max(100, 'Item name too long (max 100 characters)')
    .transform(val => val.trim())
});

export const taskParamsSchema = z.object({
  taskId: z.string().uuid('Invalid task ID format')
});

export const getAllItemsSchema = z.object({
  taskId: z.string().uuid('Invalid task ID format')
});

export const deleteItemSchema = z.object({
  itemId: z.string().uuid('Invalid item ID format')
});

export const updateItemBodySchema = z.object({
  itemName: z.string()
    .min(1, 'Item name is required')
    .max(100, 'Item name too long (max 100 characters)')
    .transform(val => val.trim())
});


export const bulkUpdateItemsBodySchema = z.array(z.string())
  .min(0, 'Items array is required')
  .max(50, 'Too many items (max 50 items per bulk update)')
  .transform(items => 
    items
      .map(item => item.trim())
      .filter(item => item.length > 0)
      .filter((item, index, arr) => 
        arr.findIndex(i => i.toLowerCase() === item.toLowerCase()) === index
      )
  );


  