// src/application/use-cases/address/set-default-address.use-case.ts
import { AddressEntity } from '../../../domain/entities/address.entity';
import { AddressRepository } from '../../../domain/repositories/address.repository';

export class SetDefaultAddressUseCase {
  constructor(private addressRepository: AddressRepository) {}

  async execute(userId: string, addressId: string): Promise<AddressEntity> {
    // Set the address as default
    return this.addressRepository.setDefault(userId, addressId);
  }
}