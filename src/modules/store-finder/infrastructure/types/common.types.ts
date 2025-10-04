export interface LocationInput {
  latitude: number;
  longitude: number;
}

export interface StoreLocationCache {
  address: string;
  latitude: number;
  longitude: number;
  distance?: number;
  phone?: string;
}

export interface SearchEngineConfig {
  apiKey: string;
  timeout: number;
  maxResults: number;
}

// ✅ FIX: Export SearchRequestParams (was missing)
export interface SearchRequestParams {
  itemName: string;
  location: LocationInput;
  radius: number;
}

export interface AmazonLinkGeneratorConfig {
  preferredDomain: string;
  searchFallback: boolean;
}

// ✅ FIX: Add alias for backward compatibility
export type SearchParams = SearchRequestParams;