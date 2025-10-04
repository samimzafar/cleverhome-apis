// src/modules/notification/infrastructure/repositories/prisma-notification.repository.ts
import { prisma } from '../../../config/Prisma/prisma';
import { NotificationEntity } from '../domain/entity/notification.entity';
import { NotificationRepository } from '../domain/repository/notifications.repository';


export class NotificationRepositoryImpl implements NotificationRepository {
  constructor() {}

  async findByUser(userId: string, limit: number = 50, onlyUnread: boolean = false): Promise<NotificationEntity[]> {
    // Prepare where condition
    const where: any = { 
      userId 
    };
    
    // Add onlyUnread filter if requested
    if (onlyUnread) {
      where.isRead = false;
    }
    
    const notifications = await prisma.notification.findMany({
      where,
      orderBy: {
        sentAt: 'desc'
      },
      take: limit
    });

    return notifications.map(notification => this.mapToEntity(notification));
  }

  async markAsRead(id: string): Promise<NotificationEntity> {
    const notification = await prisma.notification.update({
      where: { id },
      data: { 
        isRead: true
      }
    });

    return this.mapToEntity(notification);
  }

  async markAllAsRead(userId: string): Promise<number> {
    const result = await prisma.notification.updateMany({
      where: { 
        userId,
        isRead: false
      },
      data: { 
        isRead: true
      }
    });

    return result.count;
  }

  private mapToEntity(notification: any): NotificationEntity {
    return new NotificationEntity({
      id: notification.id,
      title: notification.title,
      body: notification.body,
      data: notification.data,
      sentAt: notification.sentAt,
      userId: notification.userId,
      isRead: notification.isRead
    });
  }
}