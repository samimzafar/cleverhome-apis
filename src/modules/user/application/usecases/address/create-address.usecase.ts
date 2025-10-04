// src/application/use-cases/address/create-address.use-case.ts
import { AddressEntity } from '../../../domain/entities/address.entity';
import { AddressRepository } from '../../../domain/repositories/address.repository';
import { z } from 'zod';
type CreateAddressDto = z.infer<typeof createAddressSchema>;
import { createAddressSchema } from '../../../interfaces/http/dtos/address.dto';

export class CreateAddressUseCase {
  constructor(private addressRepository: AddressRepository) {}

  async execute(userId: string, addressData: CreateAddressDto): Promise<AddressEntity> {
    // No need to check for existing addresses since users can have multiple
    
    const addressEntity = new AddressEntity({
      userId,
      label: addressData.label,
      address_lookup: addressData.address_lookup,
      street: addressData.street,
      unit: addressData.unit,
      city: addressData.city,
      postalCode: addressData.postalCode,
      province: addressData.province,
      latitude: addressData.latitude,
      longitude: addressData.longitude,
    });

    return this.addressRepository.create(addressEntity);
  }
}