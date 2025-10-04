// src/modules/store-finder/infrastructure/services/validation.service.ts

import { SearchRequestParams } from "../types/common.types";

export class ValidationService {
  static validateItemName(itemName: string): void {
    if (!itemName?.trim()) {
      throw new Error('Item name is required');
    }
    if (itemName.length > 100) {
      throw new Error('Item name must be less than 100 characters');
    }
  }

  static validateLocation(latitude: number, longitude: number): void {
    if (latitude < -90 || latitude > 90) {
      throw new Error('Latitude must be between -90 and 90');
    }
    if (longitude < -180 || longitude > 180) {
      throw new Error('Longitude must be between -180 and 180');
    }
  }

  static validateRadius(radius: number): void {
    if (radius < 1 || radius > 100) {
      throw new Error('Radius must be between 1 and 100 miles');
    }
  }

  static validateSearchParams(params: SearchRequestParams): void {
    this.validateItemName(params.itemName);
    this.validateLocation(params.location.latitude, params.location.longitude);
    this.validateRadius(params.radius);
  }
}