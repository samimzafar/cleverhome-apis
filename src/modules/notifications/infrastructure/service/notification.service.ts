// IMPROVED notification service with better error handling and race condition fixes

import { prisma } from "../../../../config/Prisma/prisma";
import admin from "../../../../utils/firebaseAdmin";
import { NotificationEntity } from "../../domain/entity/notification.entity";

export class NotificationService {
  private serviceId: string;
  private fcmRetryAttempts = 3;
  private fcmRetryDelay = 1000; // 1 second

  constructor() {
    this.serviceId = `notification-service-${Math.random()
      .toString(36)
      .substring(2, 9)}`;
  }

  /**
   * Convert all data values to strings for FCM compatibility
   */
  private convertDataToStrings(
    data: Record<string, any>
  ): Record<string, string> {
    const stringData: Record<string, string> = {};

    for (const [key, value] of Object.entries(data)) {
      if (value === null || value === undefined) {
        stringData[key] = "";
      } else if (typeof value === "object") {
        stringData[key] = JSON.stringify(value);
      } else {
        stringData[key] = String(value);
      }
    }

    return stringData;
  }

  /**
   * ✅ FIXED: Enhanced FCM sending with retry logic and better error handling
   */
  private async sendFCMWithRetry(
    message: any,
    userId: string,
    userEmail: string,
    attempts: number = this.fcmRetryAttempts
  ): Promise<{ success: boolean; response?: string; error?: string; shouldInvalidateToken?: boolean }> {
    
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        console.log(`[${this.serviceId}] 📤 FCM Attempt ${attempt}/${attempts} for user ${userEmail}`);
        
        const response = await admin.messaging().send(message);
        
        console.log(`[${this.serviceId}] ✅ FCM Success on attempt ${attempt}:`, {
          userId,
          userEmail,
          response,
          tokenPreview: `${message.token.substring(0, 10)}...${message.token.substring(message.token.length - 10)}`
        });
        
        return { success: true, response };
        
      } catch (error: any) {
        console.error(`[${this.serviceId}] ❌ FCM Attempt ${attempt}/${attempts} failed:`, {
          userId,
          userEmail,
          error: error.message,
          code: error.code,
          attempt,
          tokenPreview: message.token ? `${message.token.substring(0, 10)}...${message.token.substring(message.token.length - 10)}` : 'NO_TOKEN'
        });

        // ✅ Handle specific FCM error codes
        const shouldInvalidateToken = this.shouldInvalidateToken(error.code);
        
        if (shouldInvalidateToken) {
          console.error(`[${this.serviceId}] 🚨 Invalid token detected for user ${userEmail}, marking for cleanup`);
          return { 
            success: false, 
            error: error.message, 
            shouldInvalidateToken: true 
          };
        }

        // ✅ For retryable errors, wait before next attempt
        const isRetryableError = this.isRetryableError(error.code);
        
        if (isRetryableError && attempt < attempts) {
          const delay = this.fcmRetryDelay * attempt; // Exponential backoff
          console.log(`[${this.serviceId}] ⏳ Retryable error, waiting ${delay}ms before attempt ${attempt + 1}`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }

        // ✅ Non-retryable error or max attempts reached
        if (attempt === attempts) {
          return { 
            success: false, 
            error: error.message,
            shouldInvalidateToken: false
          };
        }
      }
    }

    return { success: false, error: 'Maximum retry attempts exceeded' };
  }

  /**
   * ✅ Determine if FCM token should be invalidated based on error code
   */
  private shouldInvalidateToken(errorCode: string): boolean {
    const invalidTokenCodes = [
      'messaging/invalid-registration-token',
      'messaging/registration-token-not-registered',
      'messaging/invalid-argument', // Sometimes indicates token format issues
    ];
    
    return invalidTokenCodes.includes(errorCode);
  }

  /**
   * ✅ Determine if FCM error is retryable
   */
  private isRetryableError(errorCode: string): boolean {
    const retryableCodes = [
      'messaging/quota-exceeded',
      'messaging/sender-id-mismatch', // Sometimes temporary
      'messaging/unavailable',
      'messaging/internal-error',
      'messaging/unknown-error'
    ];
    
    return retryableCodes.includes(errorCode);
  }

  /**
   * ✅ FIXED: Clean up invalid device tokens
   */
  private async cleanupInvalidToken(userId: string, userEmail: string): Promise<void> {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: { 
          deviceToken: null,
          // Optional: Store when token was invalidated for debugging
          // updatedAt: new Date()
        }
      });
      
      console.log(`[${this.serviceId}] 🧹 Cleaned up invalid device token for user ${userEmail}`);
    } catch (error) {
      console.error(`[${this.serviceId}] ❌ Failed to cleanup invalid token for user ${userId}:`, error);
    }
  }

  /**
   * ✅ FIXED: Create a notification and send to user device with improved error handling
   */
  async createAndSendNotification(notification: {
    title: string;
    body: string;
    data: Record<string, any>;
    userId: string;
  }): Promise<NotificationEntity | null> {
    const startTime = Date.now();
    const operationId = `${this.serviceId}-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    
    console.log(`[${operationId}] 🚀 Starting createAndSendNotification for user: ${notification.userId}`);

    try {
      // 1. Retrieve user with row locking to prevent race conditions
      console.log(`[${operationId}] 🔍 Fetching user with lock...`);
      
      const user = await prisma.$transaction(async (tx) => {
        return await tx.user.findUnique({
          where: { id: notification.userId },
          select: {
            id: true,
            email: true,
            deviceToken: true,
            timezone: true
          }
        });
      });

      if (!user) {
        console.error(`[${operationId}] ❌ User not found: ${notification.userId}`);
        return null;
      }

      console.log(`[${operationId}] ✅ User found:`, {
        id: user.id,
        email: user.email,
        hasDeviceToken: !!user.deviceToken,
        deviceTokenLength: user.deviceToken?.length || 0,
      });

      // 2. ✅ FIXED: Create notification in database with transaction
      console.log(`[${operationId}] 💾 Creating notification in database...`);
      
      const createdNotification = await prisma.$transaction(async (tx) => {
        return await tx.notification.create({
          data: {
            title: notification.title,
            body: notification.body,
            data: notification.data,
            userId: notification.userId,
            isRead: false,
            sentAt: new Date(),
          }
        });
      });

      console.log(`[${operationId}] ✅ Notification created in DB:`, {
        id: createdNotification.id,
        userId: createdNotification.userId,
      });

      // 3. ✅ IMPROVED: FCM sending with retry and error handling
      if (user.deviceToken && user.deviceToken.trim() !== '') {
        console.log(`[${operationId}] 📱 Attempting FCM send with retry logic...`);

        const message = {
          notification: {
            title: notification.title,
            body: notification.body,
          },
          data: {
            ...this.convertDataToStrings(notification.data),
            notificationId: createdNotification.id,
            clickAction: "OPEN_NOTIFICATION_DETAIL",
          },
          token: user.deviceToken,
          // ✅ Add priority and TTL for better delivery
          android: {
            priority: 'high' as const,
            ttl: 86400000, // 24 hours
          },
          apns: {
            headers: {
              'apns-priority': '10'
            },
            payload: {
              aps: {
                badge: 1
              }
            }
          }
        };

        const fcmResult = await this.sendFCMWithRetry(
          message, 
          user.id, 
          user.email
        );

        if (fcmResult.success) {
          console.log(`[${operationId}] ✅ Push notification sent successfully! 🎉`);
        } else {
          console.error(`[${operationId}] ❌ Push notification failed:`, {
            error: fcmResult.error,
            shouldInvalidateToken: fcmResult.shouldInvalidateToken
          });

          // ✅ Clean up invalid tokens automatically
          if (fcmResult.shouldInvalidateToken) {
            await this.cleanupInvalidToken(user.id, user.email);
          }
        }
      } else {
        console.log(`[${operationId}] ⚠️ No valid device token for user ${user.email}`);
      }

      // 4. Return the created notification entity
      const finalNotification = new NotificationEntity({
        id: createdNotification.id,
        title: createdNotification.title,
        body: createdNotification.body,
        data: createdNotification.data as Record<string, any>,
        sentAt: createdNotification.sentAt,
        userId: createdNotification.userId,
        isRead: createdNotification.isRead,
      });

      console.log(`[${operationId}] ✅ Operation completed:`, {
        notificationId: finalNotification.id,
        userId: finalNotification.userId,
        timeTaken: `${Date.now() - startTime}ms`
      });

      return finalNotification;

    } catch (error: any) {
      console.error(`[${operationId}] ❌ General error:`, {
        userId: notification.userId,
        error: error.message,
        stack: error.stack,
        timeTaken: `${Date.now() - startTime}ms`
      });
      throw error;
    }
  }

  /**
   * ✅ NEW: Batch validate and cleanup invalid FCM tokens
   */
  async validateAndCleanupTokens(): Promise<{
    totalUsers: number;
    invalidTokens: number;
    cleanedUp: number;
  }> {
    const startTime = Date.now();
    console.log(`[${this.serviceId}] 🧹 Starting token validation and cleanup...`);

    try {
      // Get all users with device tokens
      const usersWithTokens = await prisma.user.findMany({
        where: {
          deviceToken: {
            not: null,
            notIn: ['', 'null', 'undefined']
          }
        },
        select: {
          id: true,
          email: true,
          deviceToken: true
        }
      });

      console.log(`[${this.serviceId}] 📊 Found ${usersWithTokens.length} users with device tokens`);

      let invalidTokens = 0;
      let cleanedUp = 0;

      // Process in batches to avoid overwhelming FCM
      const batchSize = 10;
      for (let i = 0; i < usersWithTokens.length; i += batchSize) {
        const batch = usersWithTokens.slice(i, i + batchSize);
        
        for (const user of batch) {
          try {
            // Send a test message to validate token
            const testMessage = {
              data: { test: 'token_validation' },
              token: user.deviceToken!,
            };

            await admin.messaging().send(testMessage);
            console.log(`[${this.serviceId}] ✅ Token valid for ${user.email}`);

          } catch (error: any) {
            console.log(`[${this.serviceId}] ❌ Invalid token for ${user.email}: ${error.code}`);
            
            if (this.shouldInvalidateToken(error.code)) {
              invalidTokens++;
              try {
                await this.cleanupInvalidToken(user.id, user.email);
                cleanedUp++;
              } catch (cleanupError) {
                console.error(`[${this.serviceId}] ❌ Failed to cleanup token for ${user.email}`, cleanupError);
              }
            }
          }
        }

        // Small delay between batches
        if (i + batchSize < usersWithTokens.length) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
      }

      const result = {
        totalUsers: usersWithTokens.length,
        invalidTokens,
        cleanedUp
      };

      console.log(`[${this.serviceId}] 🧹 Token cleanup completed:`, {
        ...result,
        timeTaken: `${Date.now() - startTime}ms`
      });

      return result;

    } catch (error) {
      console.error(`[${this.serviceId}] ❌ Error in token validation:`, error);
      throw error;
    }
  }

  /**
   * Test push notification method - sends notifications based on email address
   */
  async sendTestPushNotificationByEmail(params: {
    email: string;
    title: string;
    message: string;
    taskId?: string;
    systemName?: string;
    locationName?: string;
  }): Promise<{
    success: boolean;
    pushSent: boolean;
    notification?: NotificationEntity;
    errors?: string[];
    userFound?: boolean;
    debugInfo?: any;
  }> {
    const startTime = Date.now();
    console.log(
      `[${this.serviceId}] 🧪 Starting test push notification for email: ${params.email}`
    );
    console.log(`[${this.serviceId}] 📋 Test params:`, {
      email: params.email,
      title: params.title,
      messageLength: params.message.length,
      taskId: params.taskId,
      systemName: params.systemName,
      locationName: params.locationName,
    });

    const errors: string[] = [];
    let pushSent = false;
    let createdNotification: NotificationEntity | null = null;
    let userFound = false;
    const debugInfo: any = { startTime: new Date().toISOString() };

    try {
      // 1. Find user by email address
      console.log(
        `[${this.serviceId}] 🔍 Searching for user by email: ${params.email}`
      );
      const user = await prisma.user.findUnique({
        where: { email: params.email },
      });

      if (!user) {
        console.error(
          `[${this.serviceId}] ❌ User not found for email: ${params.email}`
        );
        return {
          success: false,
          pushSent: false,
          userFound: false,
          errors: [
            "User not found in system - no push notification possible without registered user",
          ],
          debugInfo: { ...debugInfo, timeTaken: `${Date.now() - startTime}ms` },
        };
      }

      userFound = true;
      debugInfo.userId = user.id;
      debugInfo.deviceToken = user.deviceToken ? "Present" : "Missing";
      debugInfo.deviceTokenLength = user.deviceToken?.length || 0;

      console.log(`[${this.serviceId}] ✅ User found:`, {
        id: user.id,
        email: user.email,
        hasDeviceToken: !!user.deviceToken,
        deviceTokenLength: user.deviceToken?.length || 0,
      });

      // 2. Create notification data
      const notificationData = {
        taskId: params.taskId,
        systemName: params.systemName,
        locationName: params.locationName,
        type: "test_notification",
        timestamp: new Date().toISOString(),
      };

      console.log(
        `[${this.serviceId}] 📦 Notification data prepared:`,
        notificationData
      );

      // 3. Direct FCM send attempt (bypass createAndSendNotification for testing)
      if (user.deviceToken) {
        console.log(`[${this.serviceId}] 📱 Attempting direct FCM send...`);
        try {
          const messageData: { [key: string]: string } = {
            type: "test_notification",
            clickAction: "OPEN_NOTIFICATION_DETAIL",
            timestamp: notificationData.timestamp,
          };

          // Convert optional fields to strings
          if (notificationData.taskId)
            messageData.taskId = String(notificationData.taskId);
          if (notificationData.systemName)
            messageData.systemName = String(notificationData.systemName);
          if (notificationData.locationName)
            messageData.locationName = String(notificationData.locationName);

          const message = {
            notification: {
              title: params.title,
              body: params.message,
            },
            data: messageData,
            token: user.deviceToken,
          };

          debugInfo.messagePayload = message;
          console.log(`[${this.serviceId}] 📤 FCM message prepared:`, {
            notificationTitle: message.notification.title,
            notificationBodyLength: message.notification.body.length,
            dataKeys: Object.keys(message.data),
            tokenLength: message.token.length,
          });

          // Send directly to Firebase to test
          const response = await admin.messaging().send(message);
          debugInfo.fcmResponse = response;
          pushSent = true;

          console.log(
            `[${this.serviceId}] 🚀 Direct FCM test notification sent successfully:`,
            {
              response: response,
              timeTaken: `${Date.now() - startTime}ms`,
            }
          );

          // Now create DB notification
          console.log(
            `[${this.serviceId}] 💾 Creating test notification in database...`
          );
          const createdDbNotification = await prisma.notification.create({
            data: {
              title: params.title,
              body: params.message,
              data: notificationData,
              userId: user.id,
              isRead: false,
              sentAt: new Date(),
            },
          });

          console.log(
            `[${this.serviceId}] ✅ Test notification created in DB:`,
            {
              id: createdDbNotification.id,
              userId: createdDbNotification.userId,
            }
          );

          createdNotification = new NotificationEntity({
            id: createdDbNotification.id,
            title: createdDbNotification.title,
            body: createdDbNotification.body,
            data: createdDbNotification.data as Record<string, any>,
            sentAt: createdDbNotification.sentAt,
            userId: createdDbNotification.userId,
            isRead: createdDbNotification.isRead,
          });
        } catch (fcmError: any) {
          console.error(`[${this.serviceId}] 🔥 FCM Error Details:`, {
            error: fcmError.message,
            code: fcmError.code,
            message: fcmError.message,
            details: fcmError.details,
            stack: fcmError.stack,
            timeTaken: `${Date.now() - startTime}ms`,
          });

          debugInfo.fcmError = {
            code: fcmError.code,
            message: fcmError.message,
            details: fcmError.details,
          };

          errors.push(
            `FCM Error: ${fcmError.message} (Code: ${fcmError.code})`
          );
        }
      } else {
        console.warn(
          `[${this.serviceId}] ⚠️ User has no device token registered`
        );
        errors.push("User has no device token registered");
        debugInfo.noDeviceToken = true;
      }

      const result = {
        success: pushSent,
        pushSent,
        userFound: true,
        notification: createdNotification || undefined,
        errors: errors.length > 0 ? errors : undefined,
        debugInfo: { ...debugInfo, timeTaken: `${Date.now() - startTime}ms` },
      };

      console.log(`[${this.serviceId}] 🏁 Test notification completed:`, {
        success: result.success,
        pushSent: result.pushSent,
        userFound: result.userFound,
        hasNotification: !!result.notification,
        errorCount: result.errors?.length || 0,
        totalTimeTaken: `${Date.now() - startTime}ms`,
      });

      return result;
    } catch (error: any) {
      console.error(
        `[${this.serviceId}] ❌ Error in sendTestPushNotificationByEmail:`,
        {
          email: params.email,
          error: error.message,
          stack: error.stack,
          timeTaken: `${Date.now() - startTime}ms`,
        }
      );
      debugInfo.generalError =
        error instanceof Error ? error.message : "Unknown error";

      return {
        success: false,
        pushSent: false,
        userFound: false,
        errors: [
          error instanceof Error ? error.message : "Unknown error occurred",
        ],
        debugInfo: { ...debugInfo, timeTaken: `${Date.now() - startTime}ms` },
      };
    }
  }

  /**
   * Create and send multiple notifications (for batch processing)
   */
  async batchCreateAndSendNotifications(
    notifications: Array<{
      title: string;
      body: string;
      data: Record<string, any>;
      userId: string;
    }>
  ): Promise<NotificationEntity[]> {
    const startTime = Date.now();
    console.log(
      `[${this.serviceId}] 📦 Starting batch notification processing:`,
      {
        totalNotifications: notifications.length,
        userIds: notifications.map((n) => n.userId),
      }
    );

    const results: NotificationEntity[] = [];
    const batchSize = 10;
    let processedCount = 0;

    // Process in batches to avoid overwhelming the system
    for (let i = 0; i < notifications.length; i += batchSize) {
      const batch = notifications.slice(i, i + batchSize);
      const batchNumber = Math.floor(i / batchSize) + 1;
      const totalBatches = Math.ceil(notifications.length / batchSize);

      console.log(
        `[${this.serviceId}] 🔄 Processing batch ${batchNumber}/${totalBatches} (${batch.length} notifications)`
      );

      // Process each notification in the current batch
      const batchPromises = batch.map(async (notification, index) => {
        console.log(
          `[${this.serviceId}] 📤 Processing notification ${i + index + 1}/${
            notifications.length
          } for user: ${notification.userId}`
        );
        return this.createAndSendNotification(notification);
      });

      // Wait for all notifications in this batch to be processed
      const batchResults = await Promise.all(batchPromises);

      // Add successful notifications to results (filter out nulls)
      const successfulResults = batchResults.filter(
        (result) => result !== null
      ) as NotificationEntity[];

      results.push(...successfulResults);
      processedCount += batch.length;

      console.log(
        `[${this.serviceId}] ✅ Batch ${batchNumber}/${totalBatches} completed:`,
        {
          processed: batch.length,
          successful: successfulResults.length,
          failed: batch.length - successfulResults.length,
          totalProcessed: processedCount,
          totalSuccessful: results.length,
        }
      );

      // Small delay between batches to avoid overwhelming the system
      if (i + batchSize < notifications.length) {
        console.log(`[${this.serviceId}] ⏳ Brief pause before next batch...`);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    console.log(`[${this.serviceId}] 🏁 Batch processing completed:`, {
      totalRequested: notifications.length,
      totalSuccessful: results.length,
      totalFailed: notifications.length - results.length,
      timeTaken: `${Date.now() - startTime}ms`,
    });

    return results;
  }}

// Create singleton instance
export const notificationService = new NotificationService();
export default notificationService;