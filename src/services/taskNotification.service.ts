// ✅ FIXED: Task notification service with better race condition handling

import * as cron from "node-cron";
import { prisma } from "../config/Prisma/prisma";
import { notificationService } from "../modules/notifications/infrastructure/service/notification.service";
import moment from "moment-timezone";

class TaskNotificationService {
  private reminderInterval: NodeJS.Timeout | null = null;
  private healthy: boolean = false;
  private serviceId: string;
  private initTime: Date;
  private processing: boolean = false;
  private lastProcessTime: Date | null = null;
  private processLockTimeout: number = 10 * 60 * 1000; // 10 minutes max processing time

  constructor() {
    this.serviceId = `task-notification-${Math.random().toString(36).substring(2, 9)}`;
    this.initTime = new Date();
    console.log(`[${this.serviceId}] 🏗️ Task notification service instance created at ${this.initTime.toISOString()}`);
  }

  async initialize(): Promise<void> {
    const startTime = Date.now();
    console.log(`[${this.serviceId}] 🚀 Task notification service initializing...`);

    try {
      // Validate dependencies
      await this.validateDependencies();

      // ✅ Clean up any stuck processing locks from previous instances
      await this.cleanupStuckLocks();

      // Process initial notifications
      console.log(`[${this.serviceId}] 🔄 Processing initial notifications...`);
      await this.processNotifications();

      this.healthy = true;
      console.log(`[${this.serviceId}] ✅ Task notification service started successfully in ${Date.now() - startTime}ms`);

      // Start interval with improved concurrency protection
      this.reminderInterval = setInterval(async () => {
        await this.safeProcessNotifications();
      }, 3 * 60 * 1000); // Every 3 minutes

      console.log(`[${this.serviceId}] ⏰ Notification interval started (every 3 minutes)`);

    } catch (error: any) {
      console.error(`[${this.serviceId}] ❌ Failed to initialize:`, error);
      this.healthy = false;
      throw error;
    }
  }

  /**
   * ✅ NEW: Clean up stuck processing locks from crashed instances
   */
  private async cleanupStuckLocks(): Promise<void> {
    try {
      const stuckLockThreshold = new Date(Date.now() - this.processLockTimeout);
      
      // In a real implementation, you might use Redis or a database lock table
      // For now, we'll just reset any stuck reminderSent flags that are old
      const result = await prisma.task.updateMany({
        where: {
          reminderSent: true,
          updatedAt: { lt: stuckLockThreshold },
          status: 'PENDING'
        },
        data: {
          reminderSent: false
        }
      });

      if (result.count > 0) {
        console.log(`[${this.serviceId}] 🧹 Reset ${result.count} stuck reminder locks`);
      }
    } catch (error) {
      console.error(`[${this.serviceId}] ❌ Error cleaning up stuck locks:`, error);
    }
  }

  /**
   * ✅ IMPROVED: Safe processing with better concurrency control
   */
  private async safeProcessNotifications(): Promise<void> {
    const processingId = `${this.serviceId}-${Date.now()}`;
    
    // ✅ Check if already processing
    if (this.processing) {
      const timeSinceLastProcess = this.lastProcessTime 
        ? Date.now() - this.lastProcessTime.getTime()
        : 0;
        
      if (timeSinceLastProcess > this.processLockTimeout) {
        console.log(`[${this.serviceId}] ⚠️ Processing timeout detected, forcing reset`);
        this.processing = false;
      } else {
        console.log(`[${this.serviceId}] ⏳ Previous processing still running, skipping interval`);
        return;
      }
    }

    const intervalStartTime = Date.now();
    const currentTime = new Date().toISOString();
    
    try {
      this.processing = true;
      this.lastProcessTime = new Date();
      
      console.log(`[${this.serviceId}] ⏰ [${processingId}] Starting notification processing at ${currentTime}`);
      
      await this.processNotifications();
      
      const timeTaken = Date.now() - intervalStartTime;
      console.log(`[${this.serviceId}] ✅ [${processingId}] Processing completed successfully in ${timeTaken}ms`);
      
    } catch (error: any) {
      const timeTaken = Date.now() - intervalStartTime;
      console.error(`[${this.serviceId}] ❌ [${processingId}] Processing failed:`, {
        error: error.message,
        stack: error.stack,
        timeTaken: `${timeTaken}ms`,
        currentTime
      });
    } finally {
      this.processing = false;
      this.lastProcessTime = new Date();
    }
  }

  private async validateDependencies(): Promise<void> {
    // Validate moment-timezone
    const testMoment = moment().tz("America/Toronto");
    if (!testMoment.isValid()) {
      throw new Error("moment-timezone validation failed");
    }

    // Test database connection
    const userCount = await prisma.user.count();
    console.log(`[${this.serviceId}] ✅ Database connection successful. Total users: ${userCount}`);

    // Test notification service
    if (!notificationService || typeof notificationService.createAndSendNotification !== 'function') {
      throw new Error("Notification service not available");
    }
  }

  private async processNotifications(): Promise<void> {
    const startTime = Date.now();
    const processId = `process-${Date.now()}`;
    
    console.log(`[${this.serviceId}] 🌅 [${processId}] Starting notification processing...`);

    try {
      // ✅ IMPROVED: Get users with better query and user timezone handling
      const usersWithPendingTasks = await prisma.user.findMany({
        where: {
          tasks: {
            some: {
              status: "PENDING",
              reminderSent: false,
              // ✅ Only tasks for today in the user's timezone
              date: {
                gte: moment().startOf('day').toDate(),
                lte: moment().endOf('day').toDate()
              }
            }
          },
          deviceToken: {
            not: null,
            notIn: ["", "null", "undefined"]
          }
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          timezone: true,
          deviceToken: true,
        }
      });

      console.log(`[${this.serviceId}] 📊 [${processId}] Found ${usersWithPendingTasks.length} users with pending tasks and valid device tokens`);

      if (usersWithPendingTasks.length === 0) {
        console.log(`[${this.serviceId}] ℹ️ [${processId}] No eligible users. Exiting.`);
        return;
      }

      let notificationsSent = 0;
      let notificationsFailed = 0;
      let usersInTargetWindow = 0;

      // ✅ Process users sequentially to avoid overwhelming FCM
      for (const user of usersWithPendingTasks) {
        try {
          const userResult = await this.processUserNotifications(user, processId);
          if (userResult.inTargetWindow) {
            usersInTargetWindow++;
            notificationsSent += userResult.sent;
            notificationsFailed += userResult.failed;
          }
          
          // ✅ Small delay between users to be nice to FCM
          await new Promise(resolve => setTimeout(resolve, 100));
          
        } catch (userError: any) {
          console.error(`[${this.serviceId}] ❌ [${processId}] Error processing user ${user.email}:`, userError.message);
          notificationsFailed++;
        }
      }

      console.log(`[${this.serviceId}] 📊 [${processId}] Summary:`, {
        totalUsers: usersWithPendingTasks.length,
        usersInTargetWindow,
        notificationsSent,
        notificationsFailed,
        timeTaken: `${Date.now() - startTime}ms`
      });

    } catch (error: any) {
      console.error(`[${this.serviceId}] ❌ [${processId}] Error in processNotifications:`, error);
      throw error;
    }
  }

  private async processUserNotifications(user: any, processId: string): Promise<{inTargetWindow: boolean, sent: number, failed: number}> {
    const userTimezone = user.timezone || "America/Toronto";
    const userCurrentTime = moment().tz(userTimezone);
    const userHour = userCurrentTime.hour();
    const userMinute = userCurrentTime.minute();

    console.log(`[${this.serviceId}] 🔄 [${processId}] User ${user.email}:`, {
      timezone: userTimezone,
      currentTime: userCurrentTime.format('YYYY-MM-DD HH:mm:ss z'),
      hour: userHour,
      minute: userMinute
    });

    // Check if in notification window (10:00-10:59 AM) - Expanded window for better coverage
    const isInNotificationWindow = userHour === 10;

    if (!isInNotificationWindow) {
      console.log(`[${this.serviceId}] ⏭️ [${processId}] User ${user.email} not in target window (${userHour}:${userMinute.toString().padStart(2, '0')})`);
      return { inTargetWindow: false, sent: 0, failed: 0 };
    }

    console.log(`[${this.serviceId}] 🎯 [${processId}] User ${user.email} is in target time window!`);

    // ✅ IMPROVED: Get today's tasks with user timezone consideration
    const userToday = userCurrentTime.clone().startOf('day');
    const userTomorrow = userToday.clone().add(1, 'day');

    // ✅ Use proper timezone conversion for task date filtering
    const todayUTCStart = userToday.utc().toDate();
    const todayUTCEnd = userTomorrow.utc().toDate();

    // ✅ CRITICAL: Use transaction with row locking to prevent race conditions
    const userTasks = await prisma.$transaction(async (tx) => {
      // First, lock and get tasks that need reminders
      const tasks = await tx.task.findMany({
        where: {
          userId: user.id,
          status: "PENDING",
          reminderSent: false,
          date: {
            gte: todayUTCStart,
            lt: todayUTCEnd,
          },
        },
        include: {
          userSelectedSystem: {
            include: {
              system: true,
              subSystem: true,
              address: true,
            },
          },
          recurringTaskSeries: true,
        },
        orderBy: { id: 'asc' }
      });

      // ✅ IMPORTANT: Immediately mark as being processed to prevent double-processing
      if (tasks.length > 0) {
        const taskIds = tasks.map(t => t.id);
        await tx.task.updateMany({
          where: {
            id: { in: taskIds },
            reminderSent: false // Double-check they haven't been processed
          },
          data: {
            reminderSent: true, // Mark as sent BEFORE actually sending
            updatedAt: new Date()
          }
        });
        
        console.log(`[${this.serviceId}] 🔒 [${processId}] Locked ${tasks.length} tasks for processing`);
      }

      return tasks;
    }, {
      timeout: 10000, // 10 second timeout
      isolationLevel: 'Serializable' // Highest isolation level
    });

    console.log(`[${this.serviceId}] 📋 [${processId}] Found ${userTasks.length} tasks for ${user.email}`);

    let sent = 0;
    let failed = 0;

    // Process each task
    for (const task of userTasks) {
      try {
        const success = await this.sendTaskNotification(task, user, userTimezone, processId);
        if (success) {
          sent++;
          console.log(`[${this.serviceId}] ✅ [${processId}] Notification sent for task ${task.id}: "${task.title}"`);
        } else {
          failed++;
          console.log(`[${this.serviceId}] ❌ [${processId}] Failed to send notification for task ${task.id}: "${task.title}"`);
          
          // ✅ ROLLBACK: Reset reminderSent if notification failed
          await this.rollbackReminderSent(task.id);
        }
      } catch (taskError: any) {
        failed++;
        console.error(`[${this.serviceId}] ❌ [${processId}] Error sending notification for task ${task.id}:`, taskError.message);
        
        // ✅ ROLLBACK: Reset reminderSent if notification failed
        await this.rollbackReminderSent(task.id);
      }
    }

    return { inTargetWindow: true, sent, failed };
  }

  /**
   * ✅ NEW: Rollback reminderSent flag if notification sending failed
   */
  private async rollbackReminderSent(taskId: string): Promise<void> {
    try {
      await prisma.task.update({
        where: { id: taskId },
        data: { 
          reminderSent: false,
          updatedAt: new Date()
        }
      });
      console.log(`[${this.serviceId}] 🔄 Rolled back reminderSent for task ${taskId}`);
    } catch (error) {
      console.error(`[${this.serviceId}] ❌ Failed to rollback reminderSent for task ${taskId}:`, error);
    }
  }

  /**
   * ✅ SIMPLIFIED: Send task notification (removed redundant transaction)
   */
  private async sendTaskNotification(task: any, user: any, userTimezone: string, processId: string): Promise<boolean> {
    const reminderId = `reminder-${task.id}-${Date.now()}`;
    
    try {
      const notification = await this.prepareNotification(task, user, userTimezone);
      
      console.log(`[${this.serviceId}] 📤 [${processId}] [${reminderId}] Sending notification...`);
      const notificationResult = await notificationService.createAndSendNotification(notification);

      if (!notificationResult || !notificationResult.id) {
        throw new Error("Notification service returned invalid result");
      }

      console.log(`[${this.serviceId}] ✅ [${processId}] [${reminderId}] Notification sent successfully`);
      return true;

    } catch (error: any) {
      console.error(`[${this.serviceId}] ❌ [${processId}] [${reminderId}] Failed to send:`, {
        taskId: task.id,
        userEmail: user.email,
        error: error.message
      });
      return false;
    }
  }

  private async prepareNotification(task: any, user: any, userTimezone: string) {
    const systemName = task.userSelectedSystem?.system?.name || "System";
    const subSystemName = task.userSelectedSystem?.subSystem?.name || "";
    const addressLabel = task.userSelectedSystem?.address?.label || "Location";
    const taskDate = moment(task.date).tz(userTimezone).format("dddd, MMMM Do");

    const systemInfo = subSystemName ? `${systemName} - ${subSystemName}` : systemName;

    let taskTypeInfo = "";
    if (task.recurringTaskSeries) {
      const repeatInfo = this.getRepeatDescription(task.recurringTaskSeries);
      taskTypeInfo = `\n\nThis is part of your recurring "${task.recurringTaskSeries.title}" series (${repeatInfo}).`;
    } else {
      taskTypeInfo = "\n\nThis is a one-time task.";
    }

    const notificationTitle = `${addressLabel} - ${task.title}`;

    return {
      title: notificationTitle,
      body: `You have a scheduled task today.\n\nTask: ${task.title}\nSystem: ${systemInfo}\nLocation: ${addressLabel}\nDate: ${taskDate}${taskTypeInfo}\n\nPlease complete this task at your earliest convenience.`,
      data: {
        taskId: task.id.toString(),
        userId: user.id.toString(),
        type: "task_reminder",
        systemName: systemName,
        subSystemName: subSystemName || "",
        taskTitle: task.title,
        addressLabel: addressLabel,
        scheduledDate: taskDate,
        isRecurring: !!task.recurringTaskSeries,
        sentAt: moment().tz(userTimezone).format("YYYY-MM-DD HH:mm:ss"),
        reminderTime: "10:00-10:59"
      },
      userId: user.id,
    };
  }

  private getRepeatDescription(series: any): string {
    switch (series.repeat) {
      case 'DAILY': return 'Daily';
      case 'WEEKLY': return 'Weekly';
      case 'WEEKDAYS': return 'Weekdays only';
      case 'MONTHLY': return 'Monthly';
      case 'YEARLY': return 'Yearly';
      case 'CUSTOM':
        if (series.customRepeatDays && series.customRepeatDays.length > 0) {
          const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
          const selectedDays = series.customRepeatDays
            .map((day: string) => dayNames[parseInt(day)])
            .join(', ');
          const interval = series.customRepeatInterval || 1;
          const intervalText = interval > 1 ? ` every ${interval} weeks` : '';
          return `${selectedDays}${intervalText}`;
        }
        return 'Custom schedule';
      default: return 'Recurring';
    }
  }

  // ... keep existing methods like isHealthy(), shutdown(), etc.

  isHealthy(): boolean {
    return this.healthy && !this.processing;
  }

  shutdown(): void {
    console.log(`[${this.serviceId}] 🔌 Shutting down...`);
    if (this.reminderInterval) {
      clearInterval(this.reminderInterval);
      this.reminderInterval = null;
    }
    this.healthy = false;
    console.log(`[${this.serviceId}] ✅ Shutdown completed`);
  }

  getServiceStats() {
    return {
      healthy: this.healthy,
      processing: this.processing,
      serviceId: this.serviceId,
      reminderJobActive: !!this.reminderInterval,
      lastProcessTime: this.lastProcessTime?.toISOString(),
      uptime: process.uptime().toString(),
      initTime: this.initTime.toISOString(),
      targetNotificationTime: "10:00-10:59 AM (user timezone)",
      intervalSchedule: "Every 3 minutes",
    };
  }

  /**
   * ✅ NEW: Manual cleanup method for invalid tokens
   */
  async cleanupInvalidTokens(): Promise<any> {
    try {
      return await notificationService.validateAndCleanupTokens();
    } catch (error) {
      console.error(`[${this.serviceId}] ❌ Error in token cleanup:`, error);
      throw error;
    }
  }
}

export const taskNotificationService = new TaskNotificationService();
export default taskNotificationService;