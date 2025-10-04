// src/modules/notification/application/get-user-notifications.usecase.ts
import { NotificationEntity } from '../../domain/entity/notification.entity';
import { NotificationRepository } from '../../domain/repository/notifications.repository';



interface GetUserNotificationsRequest {
  userId: string;
  limit?: number;
  onlyUnread?: boolean;
}

export class GetUserNotificationsUseCase {
  constructor(private notificationRepository: NotificationRepository) {}

  async execute(request: GetUserNotificationsRequest): Promise<NotificationEntity[]> {
    // Default limit if not provided
    const limit = request.limit || 50;
    const onlyUnread = request.onlyUnread || false;
    
    // Get notifications for user
    return this.notificationRepository.findByUser(
      request.userId,
      limit,
      onlyUnread
    );
  }
}