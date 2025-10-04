// src/domain/repositories/system.repository.ts
import { System } from '../entities/system.entity';
// import { SubSystem } from '../entities/subsystem.entity';
// import { SystemType } from '@prisma/client';

export interface ISystemRepository {
  create(system: Omit<System, 'id' | 'createdAt' | 'updatedAt'>): Promise<System>;
  findById(id: string): Promise<System | null>;
  findByIds(ids: string[]): Promise<System[]>; // Add this line
  findAll(): Promise<System[]>;
  update(id: string, system: Partial<Omit<System, 'id' | 'createdAt' | 'updatedAt'>>): Promise<System>;
  delete(id: string): Promise<void>;
}