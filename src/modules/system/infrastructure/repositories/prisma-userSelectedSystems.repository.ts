// src/modules/system/infrastructure/repositories/userSelectedSystem.repository.ts
import { prisma } from '../../../../config/Prisma/prisma';
import { UserSelectedSystemEntity } from '../../domain/entities/userSelectedSystem.entity';
import { UserSelectedSystemRepository } from '../../domain/repositories/userSelectedSystems.repository';
import { System } from '../../domain/entities/system.entity';
import { SubSystem } from '../../domain/entities/sub-system.entity';
import { AddressEntity } from '../../../user/domain/entities/address.entity';

export class UserSelectedSystemRepositoryImpl implements UserSelectedSystemRepository {
  async create(userSelectedSystem: UserSelectedSystemEntity): Promise<UserSelectedSystemEntity> {
    const createdUserSelectedSystem = await prisma.userSelectedSystem.create({
      data: {
        userId: userSelectedSystem.userId,
        systemId: userSelectedSystem.systemId,
        subSystemId: userSelectedSystem.subSystemId,
        addressId: userSelectedSystem.addressId,
      },
      include: {
        system: true,
        subSystem: true,
        address: true,
      }
    });
    
    return this.mapToEntity(createdUserSelectedSystem);
  }

  async findById(id: string): Promise<UserSelectedSystemEntity | null> {
    const userSelectedSystem = await prisma.userSelectedSystem.findUnique({
      where: { id },
      include: {
        system: true,
        subSystem: true,
        address: true,
      }
    });

    return userSelectedSystem ? this.mapToEntity(userSelectedSystem) : null;
  }

  async findByUserAndAddress(userId: string, addressId: string): Promise<UserSelectedSystemEntity[]> {
    const userSelectedSystems = await prisma.userSelectedSystem.findMany({
      where: { 
        userId,
        addressId 
      },
      include: {
        system: true,
        subSystem: true,
        address: true,
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    return userSelectedSystems.map((userSelectedSystem: any) => this.mapToEntity(userSelectedSystem));
  }

  async findByUserAddressAndSystem(userId: string, addressId: string, systemId: string): Promise<UserSelectedSystemEntity[]> {
    const userSelectedSystems = await prisma.userSelectedSystem.findMany({
      where: { 
        userId,
        addressId,
        systemId
      },
      include: {
        system: true,
        subSystem: true,
        address: true,
      }
    });

    return userSelectedSystems.map((userSelectedSystem: any) => this.mapToEntity(userSelectedSystem));
  }

  async delete(id: string): Promise<void> {
    await prisma.userSelectedSystem.delete({
      where: { id }
    });
  }

  private mapToEntity(data: any): UserSelectedSystemEntity {
    // Map system if it exists
    let systemEntity: System | undefined = undefined;
    if (data.system) {
      systemEntity = new System(
        data.system.id,
        data.system.name,
        data.system.createdAt,
        data.system.updatedAt
      );
    }

    // Map subsystem if it exists
    let subSystemEntity: SubSystem | undefined = undefined;
    if (data.subSystem) {
      subSystemEntity = new SubSystem(
        data.subSystem.id,
        data.subSystem.name,
        data.subSystem.systemId,
        data.subSystem.createdAt,
        data.subSystem.updatedAt
      );
    }

    // Map address if it exists
    let addressEntity: AddressEntity | undefined = undefined;
    if (data.address) {
      addressEntity = new AddressEntity({
        id: data.address.id,
        userId: data.address.userId,
        label: data.address.label,
        address_lookup: data.address.address_lookup,
        street: data.address.street,
        unit: data.address.unit,
        city: data.address.city,
        postalCode: data.address.postalCode,
        province: data.address.province,
        latitude: data.address.latitude,
        longitude: data.address.longitude,
        // Remove isDefault as it's no longer in the schema
      });
    }

    return new UserSelectedSystemEntity({
      id: data.id,
      userId: data.userId,
      systemId: data.systemId,
      subSystemId: data.subSystemId,
      addressId: data.addressId,
      system: systemEntity,
      subSystem: subSystemEntity,
      address: addressEntity,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt
    });
  }
}