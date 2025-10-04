// src/modules/notification/domain/repositories/notification.repository.ts
import { NotificationEntity } from '../entity/notification.entity';


export interface NotificationRepository {
  findByUser(userId: string, limit?: number, onlyUnread?: boolean): Promise<NotificationEntity[]>;
  // markAsRead(id: string): Promise<NotificationEntity>;
  markAllAsRead(userId: string): Promise<number>;
}