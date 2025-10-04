// src/domain/repositories/address.repository.ts
import { AddressEntity } from '../entities/address.entity';

export interface AddressRepository {
  create(address: AddressEntity): Promise<AddressEntity>;
  findById(id: string): Promise<AddressEntity | null>;
  findAllByUserId(userId: string): Promise<AddressEntity[]>;
  update(id: string, address: AddressEntity): Promise<AddressEntity>;
  delete(id: string): Promise<void>;
  setDefault(userId: string, addressId: string): Promise<AddressEntity>;  // Add this method
  findDefaultByUserId(userId: string): Promise<AddressEntity | null>;    // Add this method
}