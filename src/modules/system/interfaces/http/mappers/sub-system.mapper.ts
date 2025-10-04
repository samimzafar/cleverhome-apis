// mappers/sub-system.mapper.ts
import { SubSystem } from "../../../domain/entities/sub-system.entity";
import { SubSystemResponseDto } from "../dtos/user-selected-system.dto";

export class SubSystemMapper {
  static toDto(subSystem: SubSystem): SubSystemResponseDto {
    return {
      id: subSystem.id,
      name: subSystem.name,
      systemId: subSystem.systemId,
      createdAt: subSystem.createdAt.toISOString(),
      updatedAt: subSystem.updatedAt.toISOString()
    };
  }
}