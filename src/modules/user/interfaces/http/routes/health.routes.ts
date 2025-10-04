import { Router, Request, Response } from 'express';
import { prisma } from '../../../../../config/Prisma/prisma';
import { taskSchedulerServiceInstance, taskNotificationServiceInstance } from '../../../../../server';

const router = Router();

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     tags: [Public]
 *     description: Returns 200 OK if server is running, 503 if any service is unhealthy
 *     responses:
 *       200:
 *         description: All services are healthy
 *       503:
 *         description: One or more services are unhealthy
 */
router.get('/', async (req: Request, res: Response) => {
  const report: {
    uptime: number;
    timestamp: string;
    services: {
      database: boolean;
      taskScheduler: boolean;
      taskNotification: boolean; // Added task notification service
    };
    errors?: Record<string, string>; // Make errors optional
  } = {
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    services: {
      database: false,
      taskScheduler: false,
      taskNotification: false, // Added task notification service
    },
    errors: {}, // Initialize empty but can be removed later
  };

  // DB Check
  try {
    await prisma.$queryRaw`SELECT 1`; // Lightweight DB ping
    report.services.database = true;
  } catch (err) {
    report.services.database = false;
    if (!report.errors) report.errors = {}; // Ensure errors object exists
    report.errors.database = err instanceof Error ? err.message : 'Unknown database error';
    console.error('Health check - Database error:', err);
  }

  // Task Scheduler Check
  try {
    if (!taskSchedulerServiceInstance) {
      throw new Error('Task scheduler service not initialized');
    }
    report.services.taskScheduler = taskSchedulerServiceInstance.isHealthy();
    if (!report.services.taskScheduler) {
      if (!report.errors) report.errors = {}; // Ensure errors object exists
      report.errors.taskScheduler = 'Task scheduler service reports unhealthy status';
    }
  } catch (err) {
    report.services.taskScheduler = false;
    if (!report.errors) report.errors = {}; // Ensure errors object exists
    report.errors.taskScheduler = err instanceof Error ? err.message : 'Unknown task scheduler error';
    console.error('Health check - Task scheduler error:', err);
  }

  // Task Notification Service Check
  try {
    if (!taskNotificationServiceInstance) {
      throw new Error('Task notification service not initialized');
    }
    report.services.taskNotification = taskNotificationServiceInstance.isHealthy();
    if (!report.services.taskNotification) {
      if (!report.errors) report.errors = {}; // Ensure errors object exists
      report.errors.taskNotification = 'Task notification service reports unhealthy status';
    }
  } catch (err) {
    report.services.taskNotification = false;
    if (!report.errors) report.errors = {}; // Ensure errors object exists
    report.errors.taskNotification = err instanceof Error ? err.message : 'Unknown task notification error';
    console.error('Health check - Task notification error:', err);
  }

  const allHealthy = Object.values(report.services).every(Boolean);
  
  // Clean up response if no errors (now safe with optional property)
  if (report.errors && Object.keys(report.errors).length === 0) {
    delete report.errors;
  }

  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'ok' : 'error',
    ...report,
  });
});

/**
 * @swagger
 * /health/task-notification:
 *   get:
 *     summary: Task notification service health check
 *     tags: [Public]
 *     description: Returns the health status of the task notification service
 *     responses:
 *       200:
 *         description: Task notification service is healthy
 *       503:
 *         description: Task notification service is unhealthy
 */
router.get('/task-notification', async (req: Request, res: Response): Promise<void> => {
  try {
    if (!taskNotificationServiceInstance) {
       res.status(503).json({
        status: 'error',
        message: 'Task notification service not initialized',
        timestamp: new Date().toISOString()
      });
    }
    
    const isHealthy = taskNotificationServiceInstance.isHealthy();
    
    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'ok' : 'error',
      message: isHealthy ? 'Task notification service is healthy' : 'Task notification service reports unhealthy status',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      message: err instanceof Error ? err.message : 'Unknown task notification error',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;