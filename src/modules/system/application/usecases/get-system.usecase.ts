import { ISystemRepository } from '../../domain/repositories/system.repository';
import { System } from '../../domain/entities/system.entity';

export class GetAllSystemsUseCase {
  constructor(private systemRepository: ISystemRepository) {}

  async execute(): Promise<System[]> {
    return this.systemRepository.findAll();
  }
}
