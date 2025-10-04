// ===== SHOPPING LIST ROUTES =====
import { Router } from 'express';
import { ShoppingListController } from '../controllers/shopping-list.controllers';
import { ShoppingListItemRepositoryImpl } from '../../../infrastructure/repository/prisma-shopping-list.repository';
import { TaskRepositoryImpl } from '../../../../task/infrastructure/repositories/prisma-task.repository';
import { CreateShoppingItemUseCase } from '../../../application/usecases/create-items.usecase';
import { GetShoppingItemsUseCase } from '../../../application/usecases/get-item-list.usecase';
import { DeleteShoppingItemUseCase } from '../../../application/usecases/delete-item.usecase';
import { authMiddleware } from '../../../../../middleware/auth.middleware';
import { BulkUpdateShoppingItemsUseCase } from '../../../application/usecases/update-shopping-list.usecase';

const router = Router();

// Repositories
const shoppingListRepository = new ShoppingListItemRepositoryImpl();
const taskRepository = new TaskRepositoryImpl();

// Use Cases
const createItemUseCase = new CreateShoppingItemUseCase(shoppingListRepository, taskRepository);
const getItemsUseCase = new GetShoppingItemsUseCase(shoppingListRepository, taskRepository);
const deleteItemUseCase = new DeleteShoppingItemUseCase(shoppingListRepository);
const bulkUpdateItemsUseCase = new BulkUpdateShoppingItemsUseCase(shoppingListRepository, taskRepository); 

// Controller
const shoppingListController = new ShoppingListController(
  createItemUseCase,
  getItemsUseCase,
  deleteItemUseCase,
  bulkUpdateItemsUseCase
);

/**
 * @swagger
 * /shopping-list/add-item/{taskId}:
 *   post:
 *     summary: Add item to shopping list
 *     description: Add item to task's shopping list. For non-recurring tasks, item is specific to that task. For recurring tasks, item appears on all task occurrences in the series.
 *     tags: [Shopping List]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: ID of the task to add item to
 *         example: "f6f33426-436c-4a77-8470-e9321ec102e1"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [itemName]
 *             properties:
 *               itemName:
 *                 type: string
 *                 description: Name of the shopping item
 *                 minLength: 1
 *                 maxLength: 100
 *                 example: "Grocery items"
 *           examples:
 *             groceryItem:
 *               summary: Add grocery item
 *               value:
 *                 itemName: "Milk and eggs"
 *             carWashItem:
 *               summary: Add car wash supplies
 *               value:
 *                 itemName: "Car soap and microfiber cloth"
 *     responses:
 *       201:
 *         description: Shopping item added successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                     name:
 *                       type: string
 *                     recurringTaskSeriesId:
 *                       type: string
 *                       format: uuid
 *                       description: ID of recurring series (null for non-recurring tasks)
 *                     taskId:
 *                       type: string
 *                       format: uuid
 *                       description: ID of specific task (null for recurring tasks)
 *                     isForRecurringSeries:
 *                       type: boolean
 *                       description: Whether item applies to all occurrences in recurring series
 *                     isForOneTimeTask:
 *                       type: boolean
 *                       description: Whether item is specific to one task
 *                     linkedTo:
 *                       type: string
 *                       enum: [recurring_series, one_time_task]
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                 message:
 *                   type: string
 *                   example: "Shopping item added to recurring task series"
 *       400:
 *         description: Invalid input or task ID
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Task not found
 *       500:
 *         description: Internal server error
 */
router.post('/add-item/:taskId', authMiddleware, (req, res) => 
  shoppingListController.createItem(req, res)
);

/**
 * @swagger
 * /shopping-list/items/{taskId}:
 *   get:
 *     summary: Get shopping list for a task
 *     description: Get all shopping items for a task. For non-recurring tasks, returns items specific to that task. For recurring tasks, returns items for the complete recurring series.
 *     tags: [Shopping List]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: ID of the task to get shopping items for
 *         example: "f6f33426-436c-4a77-8470-e9321ec102e1"
 *     responses:
 *       200:
 *         description: Shopping items retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                           recurringTaskSeriesId:
 *                             type: string
 *                             format: uuid
 *                           taskId:
 *                             type: string
 *                             format: uuid
 *                           isForRecurringSeries:
 *                             type: boolean
 *                           isForOneTimeTask:
 *                             type: boolean
 *                           linkedTo:
 *                             type: string
 *                             enum: [recurring_series, one_time_task]
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                     count:
 *                       type: integer
 *                       description: Total number of items
 *                     metadata:
 *                       type: object
 *                       properties:
 *                         totalItems:
 *                           type: integer
 *                         recurringItems:
 *                           type: integer
 *                         oneTimeItems:
 *                           type: integer
 *                         isEmpty:
 *                           type: boolean
 *                         hasRecurringItems:
 *                           type: boolean
 *                         hasOneTimeItems:
 *                           type: boolean
 *                 message:
 *                   type: string
 *                   example: "Found 3 shopping item(s)"
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Task not found
 *       500:
 *         description: Internal server error
 */
router.get('/items/:taskId', authMiddleware, (req, res) => 
  shoppingListController.getAllItems(req, res)
);

/**
 * @swagger
 * /shopping-list/delete-item/{itemId}:
 *   delete:
 *     summary: Delete a specific shopping item
 *     description: Delete a specific shopping list item by its ID. Works for both recurring series items and one-time task items.
 *     tags: [Shopping List]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: ID of the shopping item to delete
 *         example: "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
 *     responses:
 *       200:
 *         description: Shopping item deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Shopping item deleted successfully"
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Item not found or access denied
 *       500:
 *         description: Internal server error
 */
router.delete('/delete-item/:itemId', authMiddleware, (req, res) => 
  shoppingListController.deleteItem(req, res)
);


/**
 * @swagger
 * /shopping-list/bulk-update/{taskId}:
 *   put:
 *     summary: Bulk update shopping list (replace entire list)
 *     description: Replace the entire shopping list for a task with new items. For recurring tasks, affects all occurrences. For one-time tasks, affects only that task. Passing an empty array will clear the shopping list.
 *     tags: [Shopping List]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: ID of the task to update shopping list for
 *         example: "f6f33426-436c-4a77-8470-e9321ec102e1"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: string
 *                   minLength: 1
 *                   maxLength: 100
 *                 minItems: 0
 *                 maxItems: 50
 *                 description: Array of shopping item names (duplicates and empty strings will be filtered out)
 *                 example: ["Milk", "Bread", "Eggs", "Butter"]
 *           examples:
 *             groceryList:
 *               summary: Update with grocery items
 *               value:
 *                 items: ["Milk", "Bread", "Eggs", "Butter", "Cheese"]
 *             carWashList:
 *               summary: Update with car wash supplies
 *               value:
 *                 items: ["Car soap", "Microfiber cloths", "Tire cleaner"]
 *             clearList:
 *               summary: Clear shopping list
 *               value:
 *                 items: []
 *     responses:
 *       200:
 *         description: Shopping list updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                           recurringTaskSeriesId:
 *                             type: string
 *                             format: uuid
 *                           taskId:
 *                             type: string
 *                             format: uuid
 *                           isForRecurringSeries:
 *                             type: boolean
 *                           isForOneTimeTask:
 *                             type: boolean
 *                           linkedTo:
 *                             type: string
 *                             enum: [recurring_series, one_time_task]
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                     summary:
 *                       type: object
 *                       properties:
 *                         totalItems:
 *                           type: integer
 *                           description: Number of items in the updated list
 *                         deletedCount:
 *                           type: integer
 *                           description: Number of items that were removed
 *                         createdCount:
 *                           type: integer
 *                           description: Number of items that were created
 *                         linkedTo:
 *                           type: string
 *                           enum: [recurring_series, one_time_task]
 *                         wasCleared:
 *                           type: boolean
 *                           description: Whether the list was completely cleared
 *                         operation:
 *                           type: string
 *                           enum: [clear, replace]
 *                 message:
 *                   type: string
 *                   example: "Shopping list updated: 5 items created, 3 items removed"
 *       400:
 *         description: Invalid input or validation failed
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Task not found
 *       500:
 *         description: Internal server error
 */
router.put('/bulk-update/:taskId', authMiddleware, (req, res) => 
  shoppingListController.bulkUpdateItems(req, res)
);

/**
 * @swagger
 * /shopping-list/test:
 *   get:
 *     summary: Test shopping list routes
 *     description: Test route to verify shopping list functionality is working
 *     tags: [Shopping List]
 *     responses:
 *       200:
 *         description: Shopping list routes are working
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Shopping list routes working with RecurringTaskSeries!"
 *                 features:
 *                   type: array
 *                   items:
 *                     type: string
 *                   example: 
 *                     - "Add items (auto-links to series or task)"
 *                     - "Get items (series-aware)"
 *                     - "Delete items"
 */

router.get('/test', (req, res) => {
  res.json({ 
    message: 'Shopping list routes working with RecurringTaskSeries!',
    features: [
      'Add items (auto-links to series or task)',
      'Get items (series-aware)', 
      'Delete items'
    ],
    endpoints: {
      addItem: 'POST /add-item/:taskId',
      getItems: 'GET /items/:taskId',
      deleteItem: 'DELETE /delete-item/:itemId'
    }
  });
});

export default router;