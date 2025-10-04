// src/modules/notifications/domain/entities/notification.entity.ts
export class NotificationEntity {
  id: string;
  title: string;
  body: string;
  data: Record<string, any>;
  sentAt: Date;
  userId: string;
  isRead: boolean;

  constructor(props: {
    id?: string;
    title: string;
    body: string;
    data?: Record<string, any>;
    sentAt?: Date;
    userId: string;
    isRead?: boolean;
  }) {
    this.id = props.id ?? '';
    this.title = props.title;
    this.body = props.body;
    this.data = props.data ?? {};
    this.sentAt = props.sentAt ?? new Date();
    this.userId = props.userId;
    this.isRead = props.isRead ?? false;
  }
}