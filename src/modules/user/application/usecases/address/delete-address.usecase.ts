// src/application/use-cases/address/delete-address.use-case.ts
import { AddressRepository } from '../../../domain/repositories/address.repository';

export class DeleteAddressUseCase {
  constructor(private addressRepository: AddressRepository) {}

  async execute(userId: string, addressId: string): Promise<void> {
    // Check if address exists and belongs to user
    const existingAddress = await this.addressRepository.findById(addressId);
    
    if (!existingAddress) {
      throw new Error('Address not found');
    }
    
    if (existingAddress.userId !== userId) {
      throw new Error('Address does not belong to this user');
    }

    await this.addressRepository.delete(addressId);
  }
}