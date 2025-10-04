import { ISystemRepository } from '../../domain/repositories/system.repository';
import { System } from '../../domain/entities/system.entity';



export class CreateSystemUseCase {
  constructor(private systemRepository: ISystemRepository) {}

  async execute(params: {
    name: string;
  }): Promise<System> {
    const systemData = System.create(params);
    return this.systemRepository.create(systemData);
  }
}

