// src/application/use-cases/address/update-address.use-case.ts
import { AddressEntity } from '../../../domain/entities/address.entity';
import { AddressRepository } from '../../../domain/repositories/address.repository';
import { updateAddressSchema } from '../../../interfaces/http/dtos/address.dto';
import { z } from 'zod';type UpdateAddressSchema = z.infer<typeof updateAddressSchema>;

export class UpdateAddressUseCase {
  constructor(private addressRepository: AddressRepository) {}

  async execute(userId: string, addressId: string, addressData: UpdateAddressSchema): Promise<AddressEntity> {
    // Check if address exists and belongs to user
    const existingAddress = await this.addressRepository.findById(addressId);
    
    if (!existingAddress) {
      throw new Error('Address not found');
    }
    
    if (existingAddress.userId !== userId) {
      throw new Error('Address does not belong to this user');
    }

    // Update only the provided fields
    const updatedAddress = new AddressEntity({
      ...existingAddress,
      ...(addressData.label && { label: addressData.label }),
      ...(addressData.address_lookup && { address_lookup: addressData.address_lookup }),
      ...(addressData.street && { street: addressData.street }),
      ...(addressData.address_lookup && { addressLookup: addressData.address_lookup }),
      unit: addressData.unit, // Unit can be null or a string
      ...(addressData.city && { city: addressData.city }),
      ...(addressData.postalCode && { postalCode: addressData.postalCode }),
      ...(addressData.province && { province: addressData.province }),
      ...(addressData.latitude && { latitude: addressData.latitude }),
      ...(addressData.longitude && { longitude: addressData.longitude }),
    });

    return this.addressRepository.update(addressId, updatedAddress);
  }
}