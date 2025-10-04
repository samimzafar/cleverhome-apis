// src/application/use-cases/address/get-address.use-case.ts
import { AddressEntity } from '../../../domain/entities/address.entity';
import { AddressRepository } from '../../../domain/repositories/address.repository';

export class GetAddressUseCase {
  constructor(private addressRepository: AddressRepository) {}

  async execute(userId: string): Promise<AddressEntity[]> {
    // Changed to return all addresses for a user
    const addresses = await this.addressRepository.findAllByUserId(userId);
    return addresses;
  }
}