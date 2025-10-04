import { UserSelectedSystemEntity } from '../../domain/entities/userSelectedSystem.entity';
import { UserSelectedSystemRepository } from '../../domain/repositories/userSelectedSystems.repository';
import { ISystemRepository } from '../../domain/repositories/system.repository';
import { ISubSystemRepository } from '../../domain/repositories/sub-system.repository';
import { AddressRepository } from '../../../user/domain/repositories/address.repository';

interface CreateUserSelectedSystemRequest {
  userId: string;
  systemId: string;
  subSystemId?: string; // Optional subsystem
  addressId: string;
}

export class CreateUserSelectedSystemUseCase {
  constructor(
    private userSelectedSystemRepository: UserSelectedSystemRepository,
    private systemRepository: ISystemRepository,
    private subSystemRepository: ISubSystemRepository,
    private addressRepository: AddressRepository
  ) {}

  async execute(request: CreateUserSelectedSystemRequest): Promise<UserSelectedSystemEntity> {
    // Check 1: Validate that system exists
    const systemExists = await this.systemRepository.findById(request.systemId);
    if (!systemExists) {
      throw new Error('System not found');
    }
    
    // Check 2: Validate that address exists
    const addressExists = await this.addressRepository.findById(request.addressId);
    if (!addressExists) {
      throw new Error('Address not found');
    }
    
    // Check 3: Verify the address belongs to the user
    if (addressExists.userId !== request.userId) {
      throw new Error('Address does not belong to the current user');
    }
    
    // Check 4: If subsystem is provided, validate it
    if (request.subSystemId) {
      const subSystemExists = await this.subSystemRepository.findById(request.subSystemId);
      if (!subSystemExists) {
        throw new Error('Subsystem not found');
      }
      
      // Check 5: Verify the subsystem belongs to the system
      if (subSystemExists.systemId !== request.systemId) {
        throw new Error('Subsystem does not belong to the specified system');
      }
    }
    
    // Check 6: Check if this selection already exists
    const existingSelections = await this.userSelectedSystemRepository.findByUserAddressAndSystem(
      request.userId,
      request.addressId,
      request.systemId
    );
    
    // Look for an existing selection with the same subsystem (or lack thereof)
    const existingSelection = existingSelections.find(
      selection => selection.subSystemId === request.subSystemId
    );
    
    // If an identical selection already exists, return it instead of creating a new one
    if (existingSelection) {
      console.log(`Found existing selection with ID: ${existingSelection.id}, returning instead of creating duplicate`);
      return existingSelection;
    }
    
    // Create UserSelectedSystem entity
    const userSelectedSystem = new UserSelectedSystemEntity({
      userId: request.userId,
      systemId: request.systemId,
      subSystemId: request.subSystemId,
      addressId: request.addressId
    });
    
    return this.userSelectedSystemRepository.create(userSelectedSystem);
  }
}