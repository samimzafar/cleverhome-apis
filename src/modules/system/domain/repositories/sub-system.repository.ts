import { SubSystem } from '../entities/sub-system.entity';

export interface ISubSystemRepository {
  create(subSystem: Omit<SubSystem, 'id' | 'createdAt' | 'updatedAt'>): Promise<SubSystem>;
  findById(id: string): Promise<SubSystem | null>;
  findByIds(ids: string[]): Promise<SubSystem[]>;
  findBySystemId(systemId: string): Promise<SubSystem[]>; // Method to find subsystems by system ID
  findAll(): Promise<SubSystem[]>; // Method to find all subsystems
  update(id: string, subSystem: Partial<Omit<SubSystem, 'id' | 'createdAt' | 'updatedAt'>>): Promise<SubSystem>;
  delete(id: string): Promise<void>;
}