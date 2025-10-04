// src/modules/store-finder/domain/entities/search-result.entity.ts
import { ItemPrice } from './item-price.entity';

export interface SearchResult {
  itemName: string;
  searchLocation: {
    latitude: number;
    longitude: number;
    radius: number;
    area: string; // For caching - specific area identifier
  };
  results: ItemPrice[]; // Array of items with prices and stores
  searchedAt: Date;
  cacheKey: string;
  fromCache?: boolean; // Whether this result was served from cache
}