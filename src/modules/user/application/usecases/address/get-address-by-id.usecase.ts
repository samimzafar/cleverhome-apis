// src/application/use-cases/address/get-address-by-id.use-case.ts
import { AddressEntity } from '../../../domain/entities/address.entity';
import { AddressRepository } from '../../../domain/repositories/address.repository';

export class GetAddressByIdUseCase {
  constructor(private addressRepository: AddressRepository) {}

  async execute(userId: string, addressId: string): Promise<AddressEntity | null> {
    // Get a specific address by ID and verify it belongs to the user
    const address = await this.addressRepository.findById(addressId);
    
    if (!address || address.userId !== userId) {
      return null; // Either address doesn't exist or doesn't belong to user
    }
    
    return address;
  }
}