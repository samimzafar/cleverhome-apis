// src/modules/user/infrastructure/repositories/address.repository.ts
import { PrismaClient } from '@prisma/client';
import { AddressEntity } from '../../domain/entities/address.entity';
import { AddressRepository } from '../../domain/repositories/address.repository';

export class PrismaAddressRepository implements AddressRepository {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  async create(address: AddressEntity): Promise<AddressEntity> {
    // Check if this is the first address for the user
    const addressCount = await this.prisma.address.count({
      where: { userId: address.userId }
    });
    
    const createdAddress = await this.prisma.address.create({
      data: {
        userId: address.userId,
        label: address.label,
        address_lookup: address.address_lookup,
        street: address.street,
        unit: address.unit,
        city: address.city,
        postalCode: address.postalCode,
        province: address.province,
        latitude: address.latitude,
        longitude: address.longitude,
      },
    });

    // If it's the first address, set it as default in the user record
    if (addressCount === 0) {
      await this.prisma.user.update({
        where: { id: address.userId },
        data: { defaultAddressId: createdAddress.id }
      });
    }

    return new AddressEntity({
      id: createdAddress.id,
      userId: createdAddress.userId,
      label: createdAddress.label,
      address_lookup: createdAddress.address_lookup,
      street: createdAddress.street,
      unit: createdAddress.unit || undefined,
      city: createdAddress.city,
      postalCode: createdAddress.postalCode,
      province: createdAddress.province,
      latitude: createdAddress.latitude || undefined,
      longitude: createdAddress.longitude || undefined,
    });
  }

  async findById(id: string): Promise<AddressEntity | null> {
    const address = await this.prisma.address.findUnique({
      where: { id },
    });

    if (!address) return null;

    return new AddressEntity({
      id: address.id,
      userId: address.userId,
      label: address.label,
      address_lookup: address.address_lookup,
      street: address.street,
      unit: address.unit || undefined,
      city: address.city,
      postalCode: address.postalCode,
      province: address.province,
      latitude: address.latitude || undefined,
      longitude: address.longitude || undefined,
    });
  }

  async findAllByUserId(userId: string): Promise<AddressEntity[]> {
    const addresses = await this.prisma.address.findMany({
      where: { userId },
    });

    // Get the user's default address ID
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { defaultAddressId: true }
    });

    return addresses.map(
      (address: { id: any; userId: any; label: any; address_lookup: any; street: any; unit: any; city: any; postalCode: any; province: any; latitude: any; longitude: any; }) =>
        new AddressEntity({
          id: address.id,
          userId: address.userId,
          label: address.label,
          address_lookup: address.address_lookup,

          street: address.street,
          unit: address.unit || undefined,
          city: address.city,
          postalCode: address.postalCode,
          province: address.province,
          latitude: address.latitude || undefined,
          longitude: address.longitude || undefined,
        })
    );
  }

  async update(id: string, address: AddressEntity): Promise<AddressEntity> {
    const updatedAddress = await this.prisma.address.update({
      where: { id },
      data: {
        label: address.label,
        address_lookup: address.address_lookup,
        street: address.street,
        unit: address.unit,
        city: address.city,
        postalCode: address.postalCode,
        province: address.province,
        latitude: address.latitude,
        longitude: address.longitude,
      },
    });

    return new AddressEntity({
      id: updatedAddress.id,
      userId: updatedAddress.userId,
      label: updatedAddress.label,
      address_lookup: updatedAddress.address_lookup,
      street: updatedAddress.street,
      unit: updatedAddress.unit || undefined,
      city: updatedAddress.city,
      postalCode: updatedAddress.postalCode,
      province: updatedAddress.province,
      latitude: updatedAddress.latitude || undefined,
      longitude: updatedAddress.longitude || undefined,
    });
  }

  async delete(id: string): Promise<void> {
    // Check if this address is set as the default for the user
    const address = await this.prisma.address.findUnique({
      where: { id },
      select: { userId: true }
    });

    if (!address) return;

    // Get user to check defaultAddressId
    const user = await this.prisma.user.findUnique({
      where: { id: address.userId },
      select: { defaultAddressId: true }
    });

    // Delete the address
    await this.prisma.address.delete({
      where: { id },
    });

    // If this was the default address, find a new default if any addresses remain
    if (user && user.defaultAddressId === id) {
      const newestAddress = await this.prisma.address.findFirst({
        where: { userId: address.userId },
        orderBy: { createdAt: 'desc' },
      });

      // Update user's defaultAddressId
      await this.prisma.user.update({
        where: { id: address.userId },
        data: { defaultAddressId: newestAddress?.id || null }
      });
    }
  }

  async setDefault(userId: string, addressId: string): Promise<AddressEntity> {
    // Ensure the address exists and belongs to the user
    const address = await this.prisma.address.findFirst({
      where: { 
        id: addressId,
        userId: userId
      }
    });

    if (!address) {
      throw new Error('Address not found or does not belong to user');
    }

    // Update user's defaultAddressId
    await this.prisma.user.update({
      where: { id: userId },
      data: { defaultAddressId: addressId }
    });

    return new AddressEntity({
      id: address.id,
      userId: address.userId,
      label: address.label,
      address_lookup: address.address_lookup,
      street: address.street,
      unit: address.unit || undefined,
      city: address.city,
      postalCode: address.postalCode,
      province: address.province,
      latitude: address.latitude || undefined,
      longitude: address.longitude || undefined,
    });
  }

  async findDefaultByUserId(userId: string): Promise<AddressEntity | null> {
    // Get the user's default address ID
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { defaultAddressId: true }
    });

    if (!user || !user.defaultAddressId) return null;

    // Get the default address
    const address = await this.prisma.address.findUnique({
      where: { id: user.defaultAddressId }
    });

    if (!address) return null;

    return new AddressEntity({
      id: address.id,
      userId: address.userId,
      label: address.label,
      address_lookup: address.address_lookup,
      street: address.street,
      unit: address.unit || undefined,
      city: address.city,
      postalCode: address.postalCode,
      province: address.province,
      latitude: address.latitude || undefined,
      longitude: address.longitude || undefined,
    });
  }
}