import { prisma } from '../../../../config/Prisma/prisma';
import { ISubSystemRepository } from '../../domain/repositories/sub-system.repository';
import { SubSystem } from '../../domain/entities/sub-system.entity';

export class SubSystemRepository implements ISubSystemRepository {
  constructor() {}

  async create(subSystem: Omit<SubSystem, 'id' | 'createdAt' | 'updatedAt'>): Promise<SubSystem> {
    const createdSubSystem = await prisma.subSystem.create({
      data: {
        name: subSystem.name,
        systemId: subSystem.systemId,
      },
    });

    return new SubSystem(
      createdSubSystem.id,
      createdSubSystem.name,
      createdSubSystem.systemId,
      createdSubSystem.createdAt,
      createdSubSystem.updatedAt
    );
  }

  async findById(id: string): Promise<SubSystem | null> {
    const subSystem = await prisma.subSystem.findUnique({
      where: { id },
    });

    if (!subSystem) return null;

    return new SubSystem(
      subSystem.id,
      subSystem.name,
      subSystem.systemId,
      subSystem.createdAt,
      subSystem.updatedAt
    );
  }

  async findByIds(ids: string[]): Promise<SubSystem[]> {
    // Skip empty array to avoid prisma errors
    if (ids.length === 0) return [];
    
    const subSystems = await prisma.subSystem.findMany({
      where: { 
        id: { 
          in: ids 
        } 
      },
    });

    return subSystems.map(
      (subSystem) =>
        new SubSystem(
          subSystem.id,
          subSystem.name,
          subSystem.systemId,
          subSystem.createdAt,
          subSystem.updatedAt
        )
    );
  }

  async findBySystemId(systemId: string): Promise<SubSystem[]> {
    const subSystems = await prisma.subSystem.findMany({
      where: { systemId },
      orderBy: { createdAt: 'desc' },
    });

    return subSystems.map(
      (subSystem) =>
        new SubSystem(
          subSystem.id,
          subSystem.name,
          subSystem.systemId,
          subSystem.createdAt,
          subSystem.updatedAt
        )
    );
  }

  async findAll(): Promise<SubSystem[]> {
    const subSystems = await prisma.subSystem.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return subSystems.map(
      (subSystem) =>
        new SubSystem(
          subSystem.id,
          subSystem.name,
          subSystem.systemId,
          subSystem.createdAt,
          subSystem.updatedAt
        )
    );
  }

  async update(
    id: string,
    subSystem: Partial<Omit<SubSystem, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<SubSystem> {
    const updatedSubSystem = await prisma.subSystem.update({
      where: { id },
      data: subSystem,
    });

    return new SubSystem(
      updatedSubSystem.id,
      updatedSubSystem.name,
      updatedSubSystem.systemId,
      updatedSubSystem.createdAt,
      updatedSubSystem.updatedAt
    );
  }

  async delete(id: string): Promise<void> {
    await prisma.subSystem.delete({
      where: { id },
    });
  }
}