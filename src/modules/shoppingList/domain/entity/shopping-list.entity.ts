export class ShoppingListItemEntity {
  id: string;
  recurringTaskSeriesId?: string;
  taskId?: string;
  userId: string;
  name: string;
  createdAt: Date;

  constructor(props: {
    id?: string;
    recurringTaskSeriesId?: string;
    taskId?: string;
    userId: string;
    name: string;
    createdAt?: Date;
  }) {
    this.validateRequiredFields(props);
    this.validateExclusiveFields(props);

    this.id = props.id ?? '';
    this.recurringTaskSeriesId = props.recurringTaskSeriesId;
    this.taskId = props.taskId;
    this.userId = props.userId;
    this.name = props.name.trim();
    this.createdAt = props.createdAt ?? new Date();
  }

  private validateRequiredFields(props: any): void {
    if (!props.userId || props.userId.trim().length === 0) {
      throw new Error('User ID is required');
    }
    if (!props.name || props.name.trim().length === 0) {
      throw new Error('Item name is required');
    }
    if (props.name.trim().length > 100) {
      throw new Error('Item name too long (max 100 characters)');
    }
  }

  private validateExclusiveFields(props: any): void {
    const hasSeriesId = props.recurringTaskSeriesId && props.recurringTaskSeriesId.trim().length > 0;
    const hasTaskId = props.taskId && props.taskId.trim().length > 0;

    if (!hasSeriesId && !hasTaskId) {
      throw new Error('Either recurringTaskSeriesId or taskId is required');
    }
    if (hasSeriesId && hasTaskId) {
      throw new Error('Cannot have both recurringTaskSeriesId and taskId - choose one');
    }
  }

  // Helper methods
  isForRecurringSeries(): boolean {
    return !!this.recurringTaskSeriesId;
  }

  isForOneTimeTask(): boolean {
    return !!this.taskId;
  }

  getLinkedId(): string {
    return this.recurringTaskSeriesId || this.taskId || '';
  }
}
