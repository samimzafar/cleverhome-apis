// src/modules/task/infrastructure/http/routes/task.routes.ts
import { Router } from 'express';
import { authMiddleware } from '../../../../../middleware/auth.middleware';

import { TaskRepositoryImpl } from '../../../infrastructure/repositories/prisma-task.repository';
import { RecurringTaskSeriesRepositoryImpl } from '../../../infrastructure/repositories/prisma-recursive-task.repository';
import { UserSelectedSystemRepositoryImpl } from '../../../../system/infrastructure/repositories/prisma-userSelectedSystems.repository';
import { TaskOverrideRepositoryImpl } from '../../../infrastructure/repositories/prisma-task-override.repository';

import { CreateTaskUseCase } from '../../../application/usecases/create-task.usecase';
import { GetTasksUseCase } from '../../../application/usecases/get-tasks.usecase';
import { UpdateTaskUseCase } from '../../../application/usecases/update-task.usecase';
import { DeleteTaskUseCase } from '../../../application/usecases/delete-task.usecase';
import { CompleteTaskUseCase } from '../../../application/usecases/complete-task.usecase';

import { TaskController } from '../controllers/task.controller';
import { taskSchedulerService } from '../../../infrastructure/services/task-scheduler.service';

const router = Router();
// Repositories
const taskRepository = new TaskRepositoryImpl();
const recurringTaskSeriesRepository = new RecurringTaskSeriesRepositoryImpl();
const userSelectedSystemRepository = new UserSelectedSystemRepositoryImpl();
const taskOverrideRepository = new TaskOverrideRepositoryImpl();

// Use Cases for Tasks
const createTaskUseCase = new CreateTaskUseCase(
  taskRepository,
  recurringTaskSeriesRepository,
  userSelectedSystemRepository
);

const getTasksUseCase = new GetTasksUseCase(taskRepository);

const updateTaskUseCase = new UpdateTaskUseCase(
  taskRepository,
  recurringTaskSeriesRepository,
  taskOverrideRepository
);
const deleteTaskUseCase = new DeleteTaskUseCase(
  taskRepository,
  recurringTaskSeriesRepository,
  taskOverrideRepository
);
const completeTaskUseCase = new CompleteTaskUseCase(taskRepository);

// Controllers
const taskController = new TaskController(
  createTaskUseCase,
  getTasksUseCase,
  updateTaskUseCase,
  deleteTaskUseCase,
  completeTaskUseCase
);

/**
 * @swagger
 * /tasks/create-task:
 *   post:
 *     summary: Create/Schedule a new task with end date support
 *     description: |
 *       Creates a new task with specified details. Can be one-time or recurring using RecurringTaskSeries architecture.
 *       
 *       **Recurring Tasks with End Dates:**
 *       - Set `endDate` to automatically stop the series on that date
 *       - Leave `endDate` empty for infinite recurring tasks
 *       - End date must be after the start date
 *       - Series automatically deactivates when end date is reached
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, date, userSelectedSystemId]
 *             properties:
 *               title:
 *                 type: string
 *                 description: Brief title or name of the task
 *                 example: "Daily Exercise"
 *               userSelectedSystemId:
 *                 type: string
 *                 format: uuid
 *                 description: ID of the associated system
 *                 example: "cdf21281-42aa-4201-a29e-7099708f9dfe"
 *               date:
 *                 type: string
 *                 format: date
 *                 description: Date when the task should be completed (YYYY-MM-DD format)
 *                 example: "2025-06-18"
 *               repeat:
 *                 type: string
 *                 enum: [NO_REPEAT, DAILY, WEEKLY, WEEKDAYS, CUSTOM]
 *                 description: Repeat pattern for the task
 *                 default: NO_REPEAT
 *                 example: "DAILY"
 *               customRepeatDays:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Days of the week for custom repeat (0=Sunday, 1=Monday, etc.). Required when repeat is CUSTOM
 *                 example: ["1", "3", "5"]
 *               customRepeatInterval:
 *                 type: integer
 *                 description: Interval for custom repeat pattern (e.g., 1=every week, 2=every 2 weeks). Required when repeat is CUSTOM
 *                 minimum: 1
 *                 default: 1
 *                 example: 2
 *               endDate:
 *                 type: string
 *                 format: date
 *                 description: Optional end date for recurring tasks (YYYY-MM-DD format). Series stops generating tasks after this date.
 *                 example: "2025-12-31"
 *           examples:
 *             singleTask:
 *               summary: Create single task
 *               value:
 *                 title: "Fix kitchen sink"
 *                 userSelectedSystemId: "cdf21281-42aa-4201-a29e-7099708f9dfe"
 *                 date: "2025-06-25"
 *             dailyRecurringWithEndDate:
 *               summary: Daily recurring with end date
 *               value:
 *                 title: "Take vitamins"
 *                 userSelectedSystemId: "cdf21281-42aa-4201-a29e-7099708f9dfe"
 *                 date: "2025-06-25"
 *                 repeat: "DAILY"
 *                 endDate: "2025-12-31"
 *             weeklyRecurringInfinite:
 *               summary: Weekly recurring (infinite)
 *               value:
 *                 title: "Team meeting"
 *                 userSelectedSystemId: "cdf21281-42aa-4201-a29e-7099708f9dfe"
 *                 date: "2025-06-25"
 *                 repeat: "WEEKLY"
 *             customRecurringWithEndDate:
 *               summary: Custom recurring with end date
 *               value:
 *                 title: "Workout routine"
 *                 userSelectedSystemId: "cdf21281-42aa-4201-a29e-7099708f9dfe"
 *                 date: "2025-06-25"
 *                 repeat: "CUSTOM"
 *                 customRepeatDays: ["1", "3", "5"]
 *                 customRepeatInterval: 1
 *                 endDate: "2025-09-30"
 *     responses:
 *       201:
 *         description: Task created successfully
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
 *                     title:
 *                       type: string
 *                     date:
 *                       type: string
 *                       format: date
 *                     status:
 *                       type: string
 *                       example: "PENDING"
 *                     recurringTaskSeriesId:
 *                       type: string
 *                       format: uuid
 *                       description: ID of recurring series (null for one-time tasks)
 *                     isRecurring:
 *                       type: boolean
 *                     series:
 *                       type: object
 *                       nullable: true
 *                       properties:
 *                         id:
 *                           type: string
 *                           format: uuid
 *                         title:
 *                           type: string
 *                         repeat:
 *                           type: string
 *                         startDate:
 *                           type: string
 *                           format: date
 *                         endDate:
 *                           type: string
 *                           format: date
 *                           nullable: true
 *                           description: End date for the series (null for infinite)
 *                         isActive:
 *                           type: boolean
 *                         customRepeatDays:
 *                           type: array
 *                           items:
 *                             type: string
 *                         customRepeatInterval:
 *                           type: integer
 *                 message:
 *                   type: string
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   examples:
 *                     - "End date must be after start date"
 *                     - "Custom repeat days are required when repeat type is CUSTOM"
 *                     - "Cannot schedule task to past date"
 */
router.post('/create-task', authMiddleware, (req, res) => taskController.createTask(req, res));

/**
 * @swagger
 * /tasks/get-tasks:
 *   get:
 *     summary: Get user's tasks with filtering
 *     description: Retrieve tasks belonging to the authenticated user with optional filtering by status or system.
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, COMPLETED, OVERDUE]
 *         description: Filter tasks by status
 *         example: "PENDING"
 *       - in: query
 *         name: userSelectedSystemId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter tasks by system
 *         example: "660f9511-f3ac-52e5-b827-557766551111"
 *     responses:
 *       200:
 *         description: Tasks retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       title:
 *                         type: string
 *                       date:
 *                         type: string
 *                         format: date
 *                       status:
 *                         type: string
 *                         enum: [PENDING, COMPLETED, OVERDUE]
 *                       recurringTaskSeriesId:
 *                         type: string
 *                         format: uuid
 *                         nullable: true
 *                       isRecurring:
 *                         type: boolean
 *                 meta:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                     pending:
 *                       type: integer
 *                     completed:
 *                       type: integer
 *                     overdue:
 *                       type: integer
 *                     recurring:
 *                       type: integer
 */
router.get('/get-tasks', authMiddleware, (req, res) => taskController.getTasks(req, res));

/**
 * @swagger
 * /tasks/update-task/{taskId}:
 *   put:
 *     summary: Update task with scope control and override support
 *     description: |
 *       Update a task's properties with support for recurring conversions and pattern overrides.
 *       
 *       **Update Scopes:**
 *       - `this_only`: Update only this specific occurrence (supports overrides)
 *       - `this_and_future`: Update this occurrence + all future occurrences + series
 *       
 *       **Override Support (this_only only):**
 *       - Set `allowOverride: true` to reschedule against recurring patterns
 *       - Creates RESCHEDULE override (OverrideType.RESCHEDULE)
 *       - Task remains part of original series
 *       
 *       **Pattern Validation:**
 *       - WEEKDAYS tasks can only be moved to Mon-Fri (unless overridden)
 *       - WEEKLY tasks can only be moved to same day of week (unless overridden)
 *       - CUSTOM tasks can only be moved to allowed days (unless overridden)
 *       - For this_and_future, pattern conflicts require updating repeat type
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 example: "Updated Exercise Routine"
 *               date:
 *                 type: string
 *                 format: date
 *                 example: "2025-06-28"
 *               status:
 *                 type: string
 *                 enum: [PENDING, COMPLETED, OVERDUE]
 *               repeat:
 *                 type: string
 *                 enum: [NO_REPEAT, DAILY, WEEKLY, WEEKDAYS, CUSTOM]
 *               updateScope:
 *                 type: string
 *                 enum: [this_only, this_and_future]
 *                 default: this_only
 *               allowOverride:
 *                 type: boolean
 *                 default: false
 *                 description: Allow scheduling against recurring pattern (this_only only)
 *           examples:
 *             basicUpdate:
 *               summary: Update title (this occurrence only)
 *               value:
 *                 title: "Morning Workout"
 *                 updateScope: "this_only"
 *             overrideExample:
 *               summary: Move WEEKDAYS task to Saturday
 *               value:
 *                 date: "2025-06-28"
 *                 allowOverride: true
 *                 updateScope: "this_only"
 *             futureUpdate:
 *               summary: Update title for all future occurrences
 *               value:
 *                 title: "New Series Title"
 *                 updateScope: "this_and_future"
 *     responses:
 *       200:
 *         description: Task updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     task:
 *                       type: object
 *                     override:
 *                       type: object
 *                       nullable: true
 *                       description: Override information if pattern override was created
 *                       properties:
 *                         id:
 *                           type: string
 *                         originalDate:
 *                           type: string
 *                           format: date
 *                         overrideDate:
 *                           type: string
 *                           format: date
 *                         overrideType:
 *                           type: string
 *                           enum: [RESCHEDULE, SKIP, CUSTOM]
 *                     overrideApplied:
 *                       type: boolean
 *                 message:
 *                   type: string
 *       400:
 *         description: Invalid input or pattern violation
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: "Cannot reschedule WEEKDAYS task to weekend. Set 'allowOverride: true' to override the pattern."
 *                 hint:
 *                   type: string
 *                   example: "Set 'allowOverride: true' in your request to reschedule against the pattern"
 */
router.put('/update-task/:taskId', authMiddleware, (req, res) => taskController.updateTask(req, res));

/**
 * @swagger
 * /tasks/delete-task/{taskId}:
 *   delete:
 *     summary: Delete task with scope control and skip override support
 *     description: |
 *       Delete a task with smart handling for recurring tasks.
 *       
 *       **Delete Types:**
 *       - `single`: For one-time tasks: deletes task. For recurring tasks: creates SKIP override
 *       - `this_and_future`: Delete current + future occurrences, deactivate series, preserve past
 *       
 *       **SKIP Override (single + recurring):**
 *       - Creates TaskOverride with OverrideType.SKIP
 *       - Recurring pattern continues for future dates
 *       - This specific occurrence is permanently skipped
 *       - Scheduler will not create task for this date
 *       
 *       **Why SKIP instead of delete?**
 *       - Maintains audit trail of intentionally skipped occurrences
 *       - Prevents scheduler from recreating the task
 *       - Preserves recurring series integrity
 *       - Users can see which dates were intentionally skipped
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: deleteType
 *         schema:
 *           type: string
 *           enum: [single, this_and_future]
 *           default: single
 *         description: |
 *           Type of deletion:
 *           - single: Skip this occurrence (recurring) or delete (one-time)
 *           - this_and_future: Stop recurring series, preserve past
 *     responses:
 *       200:
 *         description: Task deleted/skipped successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: string
 *                       examples:
 *                         - "Task deleted successfully"
 *                         - "Task occurrence skipped (recurring pattern continues)"
 *                         - "Current and future occurrences stopped (past tasks preserved)"
 *                     override:
 *                       type: object
 *                       nullable: true
 *                       description: Skip override information for recurring tasks
 *                       properties:
 *                         id:
 *                           type: string
 *                         originalDate:
 *                           type: string
 *                           format: date
 *                         overrideType:
 *                           type: string
 *                           example: "SKIP"
 *                         skipApplied:
 *                           type: boolean
 *                           example: true
 */
router.delete('/delete-task/:taskId', authMiddleware, (req, res) => taskController.deleteTask(req, res));

/**
 * @swagger
 * /tasks/complete-task/{taskId}:
 *   patch:
 *     summary: Mark a task as completed
 *     description: Mark one task occurrence as COMPLETED. For recurring tasks, only affects this specific occurrence.
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: ID of the task to complete
 *     responses:
 *       200:
 *         description: Task completed successfully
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
 *                     title:
 *                       type: string
 *                     status:
 *                       type: string
 *                       example: "COMPLETED"
 *                     date:
 *                       type: string
 *                       format: date
 *                     isRecurring:
 *                       type: boolean
 *                     completedAt:
 *                       type: string
 *                       format: date-time
 *                 message:
 *                   type: string
 *                   example: "Task marked as completed"
 *       404:
 *         description: Task not found or access denied
 *       500:
 *         description: Internal server error
 */
router.patch('/complete-task/:taskId', authMiddleware, (req, res) => taskController.completeTask(req, res));


// router.post('/api/scheduler/enable-test-mode', (req, res) => {
//   taskSchedulerService.enableTestMode();
//   res.json({ success: true, message: 'Test mode enabled' });
// });

// router.post('/api/scheduler/disable-test-mode', (req, res) => {
//   taskSchedulerService.disableTestMode();
//   res.json({ success: true, message: 'Test mode disabled' });
// });

// router.post('/api/scheduler/trigger', async (req, res) => {
//   const result = await taskSchedulerService.triggerManually();
//   res.json(result);
// });

// router.get('/api/scheduler/stats', async (req, res) => {
//   try {
//     const stats = await taskSchedulerService.getStats();
//     res.json(stats);
//   } catch (error) {
//     res.status(500).json({ error: 'Failed to get stats' });
//   }
// });

export default router;