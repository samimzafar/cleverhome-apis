// src/domain/entities/system.entity.ts
export class System {
  systemId: string;
  hasSubsystems?: boolean; // Added computed field

  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
    hasSubsystems?: boolean
  ) {
    this.systemId = id;
    this.hasSubsystems = hasSubsystems;
  }

  static create(params: {
    name: string;
    description?: string;
  }): Omit<System, 'id' | 'createdAt' | 'updatedAt'> {
    return {
      systemId: crypto.randomUUID(),
      name: params.name,
    };
  }
}