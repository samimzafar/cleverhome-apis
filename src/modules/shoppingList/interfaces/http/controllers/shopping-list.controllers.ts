// ===== UPDATED SHOPPING LIST CONTROLLER =====
import { Request, Response } from "express";
import { CreateShoppingItemUseCase } from "../../../application/usecases/create-items.usecase";
import { GetShoppingItemsUseCase } from "../../../application/usecases/get-item-list.usecase";
import { DeleteShoppingItemUseCase } from "../../../application/usecases/delete-item.usecase";
// import { UpdateShoppingItemUseCase } from "../../../application/update-item.usecase"; // ✅ NEW
import { 
  createItemBodySchema, 
  taskParamsSchema,
  getAllItemsSchema, 
  deleteItemSchema,
  bulkUpdateItemsBodySchema // ✅ NEW
} from "../dtos/shopping-list.dto";
import { BulkUpdateShoppingItemsUseCase } from "../../../application/usecases/update-shopping-list.usecase";

export class ShoppingListController {
  constructor(
    private createItemUseCase: CreateShoppingItemUseCase,
    private getAllItemsUseCase: GetShoppingItemsUseCase,
    private deleteItemUseCase: DeleteShoppingItemUseCase,
    private bulkUpdateItemsUseCase: BulkUpdateShoppingItemsUseCase // ✅ NEW
  ) {}

  /**
   * ✅ UPDATED: Create shopping item (handles both recurring and one-time tasks)
   */
  async createItem(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "User not authenticated" });
        return;
      }

      const paramsValidation = taskParamsSchema.safeParse(req.params);
      if (!paramsValidation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid task ID",
          errors: paramsValidation.error.errors,
        });
        return;
      }

      const bodyValidation = createItemBodySchema.safeParse(req.body);
      if (!bodyValidation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: bodyValidation.error.errors,
        });
        return;
      }

      const { taskId } = paramsValidation.data;
      const { itemName } = bodyValidation.data;

      console.log(`🛒 Creating shopping item for task: ${taskId}, item: ${itemName}`);

      // ✅ Use case will automatically determine if it should link to series or task
      const item = await this.createItemUseCase.execute({
        taskId,
        userId,
        itemName,
      });

      res.status(201).json({
        success: true,
        data: {
          id: item.id,
          name: item.name,
          // ✅ UPDATED: New fields for RecurringTaskSeries
          recurringTaskSeriesId: item.recurringTaskSeriesId,
          taskId: item.taskId,
          isForRecurringSeries: !!item.recurringTaskSeriesId,
          isForOneTimeTask: !!item.taskId,
          linkedTo: item.recurringTaskSeriesId ? 'recurring_series' : 'one_time_task',
          createdAt: item.createdAt.toISOString(),
        },
        message: item.recurringTaskSeriesId 
          ? "Shopping item added to recurring task series" 
          : "Shopping item added to one-time task"
      });
    } catch (error) {
      console.error("Error creating shopping item:", error);
      const statusCode = this.getStatusCodeFromError(error);
      res.status(statusCode).json({
        success: false,
        message: error instanceof Error ? error.message : "An unknown error occurred",
      });
    }
  }

  /**
   * ✅ UPDATED: Get all shopping items for a task (series-aware)
   */
  async getAllItems(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "User not authenticated" });
        return;
      }

      const validationResult = getAllItemsSchema.safeParse(req.params);
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validationResult.error.errors,
        });
        return;
      }

      const { taskId } = validationResult.data;

      console.log(`🛒 Getting shopping items for task: ${taskId}`);

      // ✅ Use case will determine if task is recurring or one-time and fetch accordingly
      const items = await this.getAllItemsUseCase.execute({
        taskId,
        userId,
      });

      // ✅ ENHANCED: Include metadata about the shopping list
      const recurringItems = items.filter(item => !!item.recurringTaskSeriesId);
      const oneTimeItems = items.filter(item => !!item.taskId);

      res.status(200).json({
        success: true,
        data: {
          items: items.map((item) => ({
            id: item.id,
            name: item.name,
            // ✅ UPDATED: New fields for RecurringTaskSeries
            recurringTaskSeriesId: item.recurringTaskSeriesId,
            taskId: item.taskId,
            isForRecurringSeries: !!item.recurringTaskSeriesId,
            isForOneTimeTask: !!item.taskId,
            linkedTo: item.recurringTaskSeriesId ? 'recurring_series' : 'one_time_task',
            createdAt: item.createdAt.toISOString(),
          })),
          count: items.length,
          // ✅ NEW: Metadata about the shopping list
          metadata: {
            totalItems: items.length,
            recurringItems: recurringItems.length,
            oneTimeItems: oneTimeItems.length,
            isEmpty: items.length === 0,
            hasRecurringItems: recurringItems.length > 0,
            hasOneTimeItems: oneTimeItems.length > 0
          }
        },
        message: items.length === 0 
          ? "No shopping items found for this task"
          : `Found ${items.length} shopping item(s)`
      });
    } catch (error) {
      console.error("Error getting shopping items:", error);
      const statusCode = this.getStatusCodeFromError(error);
      res.status(statusCode).json({
        success: false,
        message: error instanceof Error ? error.message : "An unknown error occurred",
      });
    }
  }

  /**
   * ✅ UPDATED: Delete shopping item (works for both recurring and one-time)
   */
  async deleteItem(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "User not authenticated" });
        return;
      }

      const validationResult = deleteItemSchema.safeParse(req.params);
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validationResult.error.errors,
        });
        return;
      }

      const { itemId } = validationResult.data;

      console.log(`🛒 Deleting shopping item: ${itemId}`);

      await this.deleteItemUseCase.execute({ itemId, userId });

      res.status(200).json({
        success: true,
        message: "Shopping item deleted successfully",
      });
    } catch (error) {
      console.error("Error deleting shopping item:", error);
      const statusCode = this.getStatusCodeFromError(error);
      res.status(statusCode).json({
        success: false,
        message: error instanceof Error ? error.message : "An unknown error occurred",
      });
    }
  }


  async bulkUpdateItems(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "User not authenticated" });
        return;
      }

      const paramsValidation = taskParamsSchema.safeParse(req.params);
      if (!paramsValidation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid task ID",
          errors: paramsValidation.error.errors,
        });
        return;
      }

      const bodyValidation = bulkUpdateItemsBodySchema.safeParse(req.body);
      if (!bodyValidation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: bodyValidation.error.errors,
        });
        return;
      }

      const { taskId } = paramsValidation.data;
      const  items  = bodyValidation.data;

      console.log(`🛒 Bulk updating shopping items for task: ${taskId}, ${items.length} items`);

      const result = await this.bulkUpdateItemsUseCase.execute({
        taskId,
        userId,
        items,
      });

      res.status(200).json({
        success: true,
        data: {
          items: result.items.map((item) => ({
            id: item.id,
            name: item.name,
            recurringTaskSeriesId: item.recurringTaskSeriesId,
            taskId: item.taskId,
            isForRecurringSeries: !!item.recurringTaskSeriesId,
            isForOneTimeTask: !!item.taskId,
            linkedTo: item.recurringTaskSeriesId ? 'recurring_series' : 'one_time_task',
            createdAt: item.createdAt.toISOString(),
          })),
          summary: {
            totalItems: result.summary.totalItems,
            deletedCount: result.summary.deletedCount,
            createdCount: result.summary.createdCount,
            linkedTo: result.summary.linkedTo,
            wasCleared: result.summary.totalItems === 0,
            operation: result.summary.totalItems === 0 ? 'clear' : 'replace'
          }
        },
        message: result.summary.totalItems === 0
          ? `Shopping list cleared (${result.summary.deletedCount} items removed)`
          : `Shopping list updated: ${result.summary.createdCount} items created, ${result.summary.deletedCount} items removed`
      });
    } catch (error) {
      console.error("Error bulk updating shopping items:", error);
      const statusCode = this.getStatusCodeFromError(error);
      res.status(statusCode).json({
        success: false,
        message: error instanceof Error ? error.message : "An unknown error occurred",
      });
    }
  }


 

  private getStatusCodeFromError(error: unknown): number {
    if (!(error instanceof Error)) return 500;

    if (
      error.message.includes("required") ||
      error.message.includes("too long") ||
      error.message.includes("Validation failed")
    ) return 400;
    
    if (error.message.includes("not found")) return 404;
    if (error.message.includes("Unauthorized") || error.message.includes("unauthorized")) return 403;

    return 500;
  }
}

 /**
   * ✅ NEW: Bulk operations - Add multiple items at once
   */
  // async bulkCreateItems(req: Request, res: Response): Promise<void> {
  //   try {
  //     const userId = req.user?.id;
  //     if (!userId) {
  //       res.status(401).json({ success: false, message: "User not authenticated" });
  //       return;
  //     }

  //     const { taskId } = req.params;
  //     const { items } = req.body; // Array of item names

  //     if (!taskId) {
  //       res.status(400).json({ success: false, message: "Task ID is required" });
  //       return;
  //     }

  //     if (!Array.isArray(items) || items.length === 0) {
  //       res.status(400).json({ success: false, message: "Items array is required and must not be empty" });
  //       return;
  //     }

  //     const createdItems = [];
  //     const errors = [];

  //     for (const itemName of items) {
  //       try {
  //         const item = await this.createItemUseCase.execute({
  //           taskId,
  //           userId,
  //           itemName: itemName.trim(),
  //         });
  //         createdItems.push(item);
  //       } catch (error) {
  //         errors.push({
  //           itemName: itemName,
  //           error: error instanceof Error ? error.message : "Unknown error"
  //         });
  //       }
  //     }

  //     res.status(201).json({
  //       success: true,
  //       data: {
  //         createdItems: createdItems.map(item => ({
  //           id: item.id,
  //           name: item.name,
  //           recurringTaskSeriesId: item.recurringTaskSeriesId,
  //           taskId: item.taskId,
  //           isForRecurringSeries: !!item.recurringTaskSeriesId,
  //         })),
  //         errors: errors,
  //         summary: {
  //           total: items.length,
  //           created: createdItems.length,
  //           failed: errors.length
  //         }
  //       },
  //       message: `Bulk create completed: ${createdItems.length} created, ${errors.length} failed`
  //     });
  //   } catch (error) {
  //     console.error("Error bulk creating shopping items:", error);
  //     res.status(500).json({
  //       success: false,
  //       message: error instanceof Error ? error.message : "An unknown error occurred",
  //     });
  //   }
  // }