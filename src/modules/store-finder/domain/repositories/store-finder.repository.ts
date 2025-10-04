// src/modules/store-finder/domain/repositories/store-finder.repository.ts
import { SearchResult } from '../entities/search-result.entity';

interface LocationInput {
  latitude: number;
  longitude: number;
}

export interface StoreFinderRepository {
  findStoresWithItem(
    itemName: string,
    location: LocationInput,
    radius?: number
  ): Promise<SearchResult>;
  
  getCachedResult(cacheKey: string): SearchResult | null;
  setCachedResult(cacheKey: string, result: SearchResult): void;
  getCacheStats(): any;
}