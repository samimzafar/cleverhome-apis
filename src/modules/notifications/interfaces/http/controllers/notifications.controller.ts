// src/modules/notification/infrastructure/http/controllers/notification.controller.ts
import { Request, Response } from 'express';
import { GetUserNotificationsUseCase } from '../../../application/usecases/get-user-notifications.usecase';
import { getUserNotificationsQuerySchema, markNotificationAsReadSchema, testNotificationSchema  } from '../dtos/notifications.dtos';
// import { MarkNotificationAsReadUseCase } from '../../../application/mark-notification-as-read.usecase';
import { MarkAllNotificationsAsReadUseCase } from '../../../application/usecases/mark-all-notifications-as-read.usecase';
import { notificationService } from '../../../infrastructure/service/notification.service';

export class NotificationController {
  constructor(
    private getUserNotificationsUseCase: GetUserNotificationsUseCase,
    // private markNotificationAsReadUseCase: MarkNotificationAsReadUseCase,
    private markAllNotificationsAsReadUseCase: MarkAllNotificationsAsReadUseCase
  ) {}

  async getUserNotifications(req: Request, res: Response): Promise<void> {
    try {
      // Get user ID from auth middleware
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'User not authenticated' });
        return;
      }
      
      // Validate query parameters
      const validationResult = getUserNotificationsQuerySchema.safeParse(req.query);
      
      if (!validationResult.success) {
        res.status(400).json({ 
          success: false, 
          message: 'Validation failed', 
          errors: validationResult.error.errors 
        });
        return;
      }
      
      const queryParams = validationResult.data;
      
      // Get notifications for user
      const notifications = await this.getUserNotificationsUseCase.execute({
        userId,
        limit: queryParams.limit,
        onlyUnread: queryParams.onlyUnread
      });
      
      res.status(200).json({ 
        success: true, 
        data: notifications,
        meta: {
          total: notifications.length,
          unread: notifications.filter(notification => !notification.isRead).length
        }
      });
    } catch (error) {
      console.error('Error getting notifications:', error);
      res.status(500).json({ 
        success: false, 
        message: error instanceof Error ? error.message : 'An unknown error occurred' 
      });
    }
  }

 

  async markAllNotificationsAsRead(req: Request, res: Response): Promise<void> {
    try {
      // Get user ID from auth middleware
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'User not authenticated' });
        return;
      }
      
      // Mark all notifications as read
      const count = await this.markAllNotificationsAsReadUseCase.execute({ userId });
      
      res.status(200).json({ 
        success: true, 
        message: `${count} notifications marked as read`,
        data: { count }
      });
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      res.status(500).json({ 
        success: false, 
        message: error instanceof Error ? error.message : 'An unknown error occurred' 
      });
    }
  }

   /**
   * Test push notification endpoint - sends push notification based on email address
   */
  async testNotification(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const validationResult = testNotificationSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({ 
          success: false, 
          message: 'Validation failed', 
          errors: validationResult.error.errors 
        });
        return;
      }
      
      const { email, title, message, taskId, systemName, locationName } = validationResult.data;
      
      // Send test push notification based on email address
      const result = await notificationService.sendTestPushNotificationByEmail({
        email,
        title,
        message,
        taskId,
        systemName,
        locationName
      });
      
      if (result.success) {
        res.status(200).json({ 
          success: true, 
          message: 'Test push notification processed successfully',
          data: {
            email: email,
            userFound: result.userFound,
            pushSent: result.pushSent,
            notification: result.notification,
            warnings: result.errors
          }
        });
      } else {
        res.status(400).json({ 
          success: false, 
          message: 'Failed to send test push notification',
          errors: result.errors
        });
      }
    } catch (error) {
      console.error('Error sending test push notification:', error);
      res.status(500).json({ 
        success: false, 
        message: error instanceof Error ? error.message : 'An unknown error occurred' 
      });
    }
  }

}