// src/modules/notifications/application/mark-all-notifications-as-read.usecase.ts
import { NotificationRepository } from '../../domain/repository/notifications.repository';

interface MarkAllNotificationsAsReadRequest {
  userId: string;
}

export class MarkAllNotificationsAsReadUseCase {
  constructor(private notificationRepository: NotificationRepository) {}

  async execute(request: MarkAllNotificationsAsReadRequest): Promise<number> {
    return this.notificationRepository.markAllAsRead(request.userId);
  }
}