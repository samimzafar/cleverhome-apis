// mappers/user-selected-system.mapper.ts
import { UserSelectedSystemEntity } from "../../../domain/entities/userSelectedSystem.entity";
import { UserSelectedSystemResponseDto } from "../dtos/user-selected-system.dto";
import { SystemMapper } from "./system.mapper";
import { SubSystemMapper } from "./sub-system.mapper";
import { AddressMapper } from "./address.mapper";

export class UserSelectedSystemMapper {
  /**
   * Convert UserSelectedSystemEntity to DTO
   */
  static toDto(userSelectedSystem: UserSelectedSystemEntity): UserSelectedSystemResponseDto {
    if (!userSelectedSystem) {
      throw new Error('UserSelectedSystem entity is required for mapping');
    }

    return {
      id: userSelectedSystem.id,
      userId: userSelectedSystem.userId,
      systemId: userSelectedSystem.systemId,
      subSystemId: userSelectedSystem.subSystemId || undefined,
      addressId: userSelectedSystem.addressId,
      system: userSelectedSystem.system ? SystemMapper.toDto(userSelectedSystem.system) : undefined,
      subSystem: userSelectedSystem.subSystem ? SubSystemMapper.toDto(userSelectedSystem.subSystem) : undefined,
      address: userSelectedSystem.address ? AddressMapper.toDto(userSelectedSystem.address) : undefined,
      createdAt: this.formatDate(userSelectedSystem.createdAt),
      updatedAt: this.formatDate(userSelectedSystem.updatedAt)
    };
  }

  /**
   * Convert multiple UserSelectedSystemEntity instances to DTOs
   */
  static toDtoArray(userSelectedSystems: UserSelectedSystemEntity[]): UserSelectedSystemResponseDto[] {
    if (!Array.isArray(userSelectedSystems)) {
      return [];
    }

    return userSelectedSystems.map(entity => this.toDto(entity));
  }

  /**
   * Convert to a minimal DTO (without related entities)
   */
  static toMinimalDto(userSelectedSystem: UserSelectedSystemEntity): Omit<UserSelectedSystemResponseDto, 'system' | 'subSystem' | 'address'> {
    if (!userSelectedSystem) {
      throw new Error('UserSelectedSystem entity is required for mapping');
    }

    return {
      id: userSelectedSystem.id,
      userId: userSelectedSystem.userId,
      systemId: userSelectedSystem.systemId,
      subSystemId: userSelectedSystem.subSystemId || undefined,
      addressId: userSelectedSystem.addressId,
      createdAt: this.formatDate(userSelectedSystem.createdAt),
      updatedAt: this.formatDate(userSelectedSystem.updatedAt)
    };
  }

  /**
   * Convert to DTO with only system information (for system listing)
   */
  static toDtoWithSystemOnly(userSelectedSystem: UserSelectedSystemEntity): UserSelectedSystemResponseDto {
    if (!userSelectedSystem) {
      throw new Error('UserSelectedSystem entity is required for mapping');
    }

    return {
      id: userSelectedSystem.id,
      userId: userSelectedSystem.userId,
      systemId: userSelectedSystem.systemId,
      subSystemId: userSelectedSystem.subSystemId || undefined,
      addressId: userSelectedSystem.addressId,
      system: userSelectedSystem.system ? SystemMapper.toDto(userSelectedSystem.system) : undefined,
      subSystem: userSelectedSystem.subSystem ? SubSystemMapper.toDto(userSelectedSystem.subSystem) : undefined,
      // Explicitly exclude address
      address: undefined,
      createdAt: this.formatDate(userSelectedSystem.createdAt),
      updatedAt: this.formatDate(userSelectedSystem.updatedAt)
    };
  }

  /**
   * Create a grouped response by system
   */
  static toGroupedBySystemDto(userSelectedSystems: UserSelectedSystemEntity[]): Record<string, UserSelectedSystemResponseDto[]> {
    if (!Array.isArray(userSelectedSystems)) {
      return {};
    }

    const grouped: Record<string, UserSelectedSystemResponseDto[]> = {};

    userSelectedSystems.forEach(entity => {
      const systemName = entity.system?.name || 'Unknown System';
      
      if (!grouped[systemName]) {
        grouped[systemName] = [];
      }
      
      grouped[systemName].push(this.toDto(entity));
    });

    return grouped;
  }

  /**
   * Convert to a summary DTO for dashboard/overview purposes
   */
  static toSummaryDto(userSelectedSystem: UserSelectedSystemEntity): {
    id: string;
    systemName: string;
    subSystemName?: string;
    addressLabel: string;
    hasSubSystem: boolean;
    displayName: string;
    createdAt: string;
  } {
    if (!userSelectedSystem) {
      throw new Error('UserSelectedSystem entity is required for mapping');
    }

    return {
      id: userSelectedSystem.id,
      systemName: userSelectedSystem.system?.name || 'Unknown System',
      subSystemName: userSelectedSystem.subSystem?.name,
      addressLabel: userSelectedSystem.address?.label || 'Unknown Address',
      hasSubSystem: userSelectedSystem.hasSubSystem(),
      displayName: userSelectedSystem.getDisplayName(),
      createdAt: this.formatDate(userSelectedSystem.createdAt)
    };
  }

  /**
   * Helper method to safely format dates
   */
  private static formatDate(date: Date | string): string {
    if (!date) {
      return new Date().toISOString();
    }

    if (date instanceof Date) {
      return date.toISOString();
    }

    // If it's already a string, validate it's a valid date
    try {
      return new Date(date).toISOString();
    } catch (error) {
      console.warn('Invalid date format received:', date);
      return new Date().toISOString();
    }
  }

  /**
   * Check if entity has all required related data
   */
  static hasCompleteData(userSelectedSystem: UserSelectedSystemEntity): boolean {
    return !!(
      userSelectedSystem &&
      userSelectedSystem.system &&
      userSelectedSystem.address &&
      (!userSelectedSystem.subSystemId || userSelectedSystem.subSystem)
    );
  }

  /**
   * Filter entities that have complete related data
   */
  static filterCompleteEntities(userSelectedSystems: UserSelectedSystemEntity[]): UserSelectedSystemEntity[] {
    if (!Array.isArray(userSelectedSystems)) {
      return [];
    }

    return userSelectedSystems.filter(entity => this.hasCompleteData(entity));
  }
}