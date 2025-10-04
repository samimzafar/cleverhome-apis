import { System } from './system.entity';
import { SubSystem } from './sub-system.entity';
import { AddressEntity } from '../../../user/domain/entities/address.entity';

export interface UserSelectedSystemProps {
  id?: string;
  userId: string;
  systemId: string;
  subSystemId?: string | null;
  addressId: string;
  system?: System;
  subSystem?: SubSystem | null;
  address?: AddressEntity;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export class UserSelectedSystemEntity {
  id: string;
  userId: string;
  systemId: string;
  subSystemId?: string | null;
  addressId: string;
  system?: System;
  subSystem?: SubSystem | null;
  address?: AddressEntity;
  createdAt: Date;
  updatedAt: Date;

  constructor(props: UserSelectedSystemProps) {
    this.id = props.id ?? '';
    this.userId = props.userId;
    this.systemId = props.systemId;
    this.subSystemId = props.subSystemId ?? null;
    this.addressId = props.addressId;
    this.system = props.system;
    this.subSystem = props.subSystemId ? props.subSystem : null;
    this.address = props.address;
    
    // Handle Date conversion for createdAt
    if (props.createdAt) {
      this.createdAt = props.createdAt instanceof Date ? props.createdAt : new Date(props.createdAt);
    } else {
      this.createdAt = new Date();
    }
    
    // Handle Date conversion for updatedAt
    if (props.updatedAt) {
      this.updatedAt = props.updatedAt instanceof Date ? props.updatedAt : new Date(props.updatedAt);
    } else {
      this.updatedAt = new Date();
    }
  }

  /**
   * Check if this selection has a subsystem
   */
  hasSubSystem(): boolean {
    return !!this.subSystemId && !!this.subSystem;
  }

  /**
   * Get the display name for this selection
   */
  getDisplayName(): string {
    const systemName = this.system?.name || 'Unknown System';
    const subSystemName = this.subSystem?.name;
    
    return subSystemName ? `${systemName} - ${subSystemName}` : systemName;
  }

  /**
   * Check if this selection is for a specific system
   */
  isForSystem(systemId: string): boolean {
    return this.systemId === systemId;
  }

  /**
   * Check if this selection is for a specific subsystem
   */
  isForSubSystem(subSystemId: string): boolean {
    return this.subSystemId === subSystemId;
  }

  /**
   * Get a unique identifier for this selection combining system and subsystem
   */
  getUniqueKey(): string {
    return this.subSystemId 
      ? `${this.systemId}-${this.subSystemId}`
      : `${this.systemId}`;
  }
}