// src/modules/notifications/interfaces/http/dtos/notification.dto.ts
import { z } from 'zod';

export const getUserNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  onlyUnread: z.coerce.boolean().optional().default(false)
});

export const markNotificationAsReadSchema = z.object({
  id: z.string().uuid()
});

// New schema for testing notifications
export const testNotificationSchema = z.object({
  title: z.string().min(1).max(100),
  message: z.string().min(1).max(500),
  email: z.string().email(),
  taskId: z.string().uuid().optional(),
  systemName: z.string().optional(),
  locationName: z.string().optional()
});