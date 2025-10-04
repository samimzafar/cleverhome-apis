export enum OverrideType {
  RESCHEDULE = 'RESCHEDULE',
  SKIP = 'SKIP',
  CUSTOM = 'CUSTOM'
}

export class TaskOverrideEntity {
  id: string;
  recurringTaskSeriesId: string;
  originalDate: Date;
  overrideDate: Date | null;
  overrideTitle: string | null;
  overrideType: OverrideType;
  createdAt: Date;
  updatedAt: Date;

  constructor(props: {
    id?: string;
    recurringTaskSeriesId: string;
    originalDate: Date;
    overrideDate?: Date | null;
    overrideTitle?: string | null;
    overrideType?: OverrideType;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = props.id ?? '';
    this.recurringTaskSeriesId = props.recurringTaskSeriesId;
    this.originalDate = props.originalDate;
    this.overrideDate = props.overrideDate ?? null;
    this.overrideTitle = props.overrideTitle ?? null;
    this.overrideType = props.overrideType ?? OverrideType.RESCHEDULE;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }
}
