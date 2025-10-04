// src/domain/entities/subsystem.entity.ts
export class SubSystem {
  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly systemId: string,
    public readonly createdAt: Date,
    public readonly updatedAt: Date
  ) {}

  static create(params: {
    name: string;
    systemId: string;
  }): Omit<SubSystem, 'id' | 'createdAt' | 'updatedAt'> {
    return {
      name: params.name,
      systemId: params.systemId,
   };
  }
}