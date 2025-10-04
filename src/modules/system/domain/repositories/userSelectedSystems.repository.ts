import { UserSelectedSystemEntity } from '../entities/userSelectedSystem.entity';

export interface UserSelectedSystemRepository {
  create(userSelectedSystem: UserSelectedSystemEntity): Promise<UserSelectedSystemEntity>;
  findById(id: string): Promise<UserSelectedSystemEntity | null>;
  findByUserAndAddress(userId: string, addressId: string): Promise<UserSelectedSystemEntity[]>;
  findByUserAddressAndSystem(userId: string, addressId: string, systemId: string): Promise<UserSelectedSystemEntity[]>;
  delete(id: string): Promise<void>;
}