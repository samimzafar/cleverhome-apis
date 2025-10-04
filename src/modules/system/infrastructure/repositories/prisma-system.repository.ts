// src/infrastructure/repositories/system.repository.ts
import { prisma } from '../../../../config/Prisma/prisma';
import { ISystemRepository } from '../../domain/repositories/system.repository';
import { System } from '../../domain/entities/system.entity';

export class SystemRepository implements ISystemRepository {
  constructor() {}

  async create(system: Omit<System, 'id' | 'createdAt' | 'updatedAt'>): Promise<System> {
    const createdSystem = await prisma.system.create({
      data: {
        name: system.name,
      },
    });

    return new System(
      createdSystem.id,
      createdSystem.name,
      createdSystem.createdAt,
      createdSystem.updatedAt,
      false // No subsystems for newly created system
    );
  }

  async findById(id: string): Promise<System | null> {
    const system = await prisma.system.findUnique({
      where: { id },
      include: {
        subSystems: {
          take: 1 // We just need to know if there are any subsystems
        }
      }
    });

    if (!system) return null;

    return new System(
      system.id,
      system.name,
      system.createdAt,
      system.updatedAt,
      system.subSystems.length > 0
    );
  }

  async findAll(): Promise<System[]> {
    const systems = await prisma.system.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        subSystems: {
          take: 1 // We just need to know if there are any subsystems
        }
      }
    });

    return systems.map(
      (system) =>
        new System(
          system.id,
          system.name,
          system.createdAt,
          system.updatedAt,
          system.subSystems.length > 0
        )
    );
  }

  async update(
    id: string,
    system: Partial<Omit<System, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<System> {
    const updatedSystem = await prisma.system.update({
      where: { id },
      data: system,
      include: {
        subSystems: {
          take: 1 // We just need to know if there are any subsystems
        }
      }
    });

    return new System(
      updatedSystem.id,
      updatedSystem.name,
      updatedSystem.createdAt,
      updatedSystem.updatedAt,
      updatedSystem.subSystems.length > 0
    );
  }

  async delete(id: string): Promise<void> {
    await prisma.system.delete({
      where: { id },
    });
  }

  async findByIds(ids: string[]): Promise<System[]> {
    const systems = await prisma.system.findMany({
      where: {
        id: {
          in: ids
        }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        subSystems: {
          take: 1 // We just need to know if there are any subsystems
        }
      }
    });

    return systems.map(
      (system) =>
        new System(
          system.id,
          system.name,
          system.createdAt,
          system.updatedAt,
          system.subSystems.length > 0
        )
    );
  }
}