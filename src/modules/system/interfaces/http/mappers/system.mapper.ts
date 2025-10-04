import { System } from "../../../domain/entities/system.entity";
import { SystemResponseDto } from "../dtos/user-selected-system.dto";

export class SystemMapper {
  static toDto(system: System): SystemResponseDto {
    return {
      id: system.id,
      name: system.name,
      createdAt: system.createdAt.toISOString(),
      updatedAt: system.updatedAt.toISOString()
    };
  }
}