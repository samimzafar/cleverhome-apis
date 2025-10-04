// task/domain/entities/task.entity.ts (FIXED - Added endDate to recurringTaskSeries interface)

import { RepeatType, TaskStatus } from '@prisma/client';
import { UserSelectedSystemEntity } from '../../../system/domain/entities/userSelectedSystem.entity';

export class TaskEntity {
  id: string;
  userId: string;
  userSelectedSystemId?: string;
  recurringTaskSeriesId?: string;
  originalScheduledDate?: Date; // ✅ ADDED: Track original date for overridden tasks
  title: string;
  date: Date;
  status: TaskStatus;
  isOverride: boolean; // ✅ ADDED: Mark if this is an override
  userSelectedSystem?: UserSelectedSystemEntity;
  // ✅ FIXED: Added missing endDate property to recurringTaskSeries interface
  recurringTaskSeries?: {
    id: string;
    title: string;
    repeat: RepeatType;
    customRepeatDays: string[];
    customRepeatInterval: number;
    isActive: boolean;
    startDate: Date;
    endDate: Date | string | null; // ✅ CRITICAL: This was missing!
  };
  createdAt: Date;
  updatedAt: Date;

  constructor(props: {
    id?: string;
    userId: string;
    userSelectedSystemId?: string;
    recurringTaskSeriesId?: string;
    originalScheduledDate?: Date; // ✅ ADDED
    title: string;
    date: Date;
    status?: TaskStatus;
    isOverride?: boolean; // ✅ ADDED
    userSelectedSystem?: UserSelectedSystemEntity;
    // ✅ FIXED: Added missing endDate property to constructor interface too
    recurringTaskSeries?: {
      id: string;
      title: string;
      repeat: RepeatType;
      customRepeatDays: string[];
      customRepeatInterval: number;
      isActive: boolean;
      startDate: Date;
      endDate: Date | string | null; // ✅ CRITICAL: Added this property!
    };
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = props.id ?? '';
    this.userId = props.userId;
    this.userSelectedSystemId = props.userSelectedSystemId;
    this.recurringTaskSeriesId = props.recurringTaskSeriesId;
    this.originalScheduledDate = props.originalScheduledDate; // ✅ ADDED
    this.title = props.title;
    this.date = props.date;
    this.status = props.status ?? TaskStatus.PENDING;
    this.isOverride = props.isOverride ?? false; // ✅ ADDED
    this.userSelectedSystem = props.userSelectedSystem;
    this.recurringTaskSeries = props.recurringTaskSeries;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }
}