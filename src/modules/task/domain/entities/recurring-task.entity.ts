// task/domain/entities/recurring-task.entity.ts

import { RepeatType } from "@prisma/client";

export class RecurringTaskSeriesEntity {
  id: string;
  userId: string;
  userSelectedSystemId: string;
  title: string;
  startDate: Date;
  endDate: Date | string | null;
  repeat: RepeatType;
  customRepeatDays: string[];
  customRepeatInterval: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;

  constructor(props: {
    id?: string;
    userId: string;
    userSelectedSystemId: string;
    title: string;
    startDate: Date;
    endDate: Date | string | null;
    repeat: RepeatType;
    customRepeatDays?: string[];
    customRepeatInterval?: number;
    isActive?: boolean;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = props.id ?? "";
    this.userId = props.userId;
    this.userSelectedSystemId = props.userSelectedSystemId;
    this.title = props.title;
    this.startDate = props.startDate;
    this.endDate = props.endDate; // ✅ NEW
    this.repeat = props.repeat;
    this.customRepeatDays = props.customRepeatDays ?? [];
    this.customRepeatInterval = props.customRepeatInterval ?? 1;
    this.isActive = props.isActive ?? true;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }
}
