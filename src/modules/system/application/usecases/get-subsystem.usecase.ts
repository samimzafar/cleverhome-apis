import { SubSystem } from '../../domain/entities/sub-system.entity';
import { ISubSystemRepository } from '../../domain/repositories/sub-system.repository';

export class GetSubSystemsBySystemUseCase {
  constructor(private subSystemRepository: ISubSystemRepository) {}

  async execute(systemId: string): Promise<SubSystem[]> {
    // If systemId is 'all', fetch all subsystems regardless of system
    if (systemId === 'all') {
      return this.subSystemRepository.findAll();
    }
    
    // Otherwise, maintain the existing behavior
    return this.subSystemRepository.findBySystemId(systemId);
  }
}