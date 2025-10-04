// src/modules/notification/infrastructure/http/routes/notification.routes.ts
import { Router } from 'express';
import { authMiddleware } from '../../../../../middleware/auth.middleware';
import { NotificationRepositoryImpl } from '../../../infrastructure/prisma-notification.repository';
import { GetUserNotificationsUseCase } from '../../../application/usecases/get-user-notifications.usecase';
import { NotificationController } from '../controllers/notifications.controller';
// import { MarkNotificationAsReadUseCase } from '../../../application/mark-notification-as-read.usecase';
import { MarkAllNotificationsAsReadUseCase } from '../../../application/usecases/mark-all-notifications-as-read.usecase';

const router = Router();

// Repositories
const notificationRepository = new NotificationRepositoryImpl();

// Use Cases
const getUserNotificationsUseCase = new GetUserNotificationsUseCase(notificationRepository);
// const markNotificationAsReadUseCase = new MarkNotificationAsReadUseCase(notificationRepository);
const markAllNotificationsAsReadUseCase = new MarkAllNotificationsAsReadUseCase(notificationRepository);

// Controllers
const notificationController = new NotificationController(
  getUserNotificationsUseCase,
  // markNotificationAsReadUseCase,
  markAllNotificationsAsReadUseCase
);

/**
 * @swagger
 * /notifications/:
 *   get:
 *     summary: Retrieve notifications for the authenticated user
 *     description: Returns a paginated list of notifications for the authenticated user, including system alerts, task reminders, and account updates. Supports filtering by read status and limiting results.
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 50
 *         description: Maximum number of notifications to return
 *         example: 25
 *       - in: query
 *         name: onlyUnread
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Return only unread notifications
 *         example: true
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [TASK_REMINDER, SYSTEM_ALERT, ACCOUNT_UPDATE, MAINTENANCE_DUE]
 *         description: Filter notifications by type
 *         example: "TASK_REMINDER"
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           minimum: 0
 *           default: 0
 *         description: Number of notifications to skip for pagination
 *         example: 0
 *     responses:
 *       200:
 *         description: Notifications retrieved successfully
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
 *                         example: "bb0f9511-f3ac-52e5-b827-557766556666"
 *                       title:
 *                         type: string
 *                         example: "Task Reminder: Replace air filter"
 *                       message:
 *                         type: string
 *                         example: "Your HVAC air filter replacement is due today"
 *                       type:
 *                         type: string
 *                         example: "TASK_REMINDER"
 *                       isRead:
 *                         type: boolean
 *                         example: false
 *                       priority:
 *                         type: string
 *                         enum: [LOW, MEDIUM, HIGH, URGENT]
 *                         example: "MEDIUM"
 *                       relatedTaskId:
 *                         type: string
 *                         format: uuid
 *                         example: "770f9511-f3ac-52e5-b827-557766552222"
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         example: "2024-01-15T09:00:00Z"
 *                       readAt:
 *                         type: string
 *                         format: date-time
 *                         nullable: true
 *                         example: null
 *                 meta:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                       description: Total number of notifications for the user
 *                       example: 47
 *                     unread:
 *                       type: integer
 *                       description: Number of unread notifications
 *                       example: 12
 *                     filtered:
 *                       type: integer
 *                       description: Number of notifications matching current filters
 *                       example: 25
 *                     limit:
 *                       type: integer
 *                       example: 25
 *                     offset:
 *                       type: integer
 *                       example: 0
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Authentication required"
 *       500:
 *         description: Internal server error occurred while retrieving notifications
 */

router.get('/', authMiddleware, (req, res) => notificationController.getUserNotifications(req, res));


/**
 * @swagger
 * /notifications/mark-all-read:
 *   post:
 *     summary: Mark all notifications as read
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All notifications marked as read
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post('/mark-all-read', authMiddleware, (req, res) => notificationController.markAllNotificationsAsRead(req, res));



router.post('/test', (req, res) => notificationController.testNotification(req, res));

export default router;