import { ISystemRepository } from '../../domain/repositories/system.repository';
import { SubSystem } from '../../domain/entities/sub-system.entity';
import { ISubSystemRepository } from '../../domain/repositories/sub-system.repository';


export class CreateSubSystemUseCase {
  constructor(
    private subSystemRepository: ISubSystemRepository,
    private systemRepository: ISystemRepository
  ) {}

  async execute(params: {
    name: string;
    systemId: string;
  }): Promise<SubSystem> {
    // Check if system exists
    const system = await this.systemRepository.findById(params.systemId);
    if (!system) {
      throw new Error('System not found');
    }

    const subSystemData = SubSystem.create(params);
    return this.subSystemRepository.create(subSystemData);
  }
}

