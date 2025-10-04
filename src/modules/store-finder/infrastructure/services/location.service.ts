
// src/modules/store-finder/infrastructure/services/store-location.service.ts

import { ApiService } from "./api.service";
import { CacheService } from "./cache.service";
import { LocationInput, StoreLocationCache } from "../types/common.types";

export class StoreLocationService {
  private apiService: ApiService;
  private cacheService: CacheService;
  private readonly STORE_LOCATION_TTL = 7 * 24 * 60 * 60; // 7 days
  private readonly apiKey: string;

  constructor(apiKey: string, cacheService: CacheService) {
    if (!apiKey) {
      throw new Error('API key is required for StoreLocationService');
    }
    this.apiKey = apiKey;
    this.apiService = new ApiService();
    this.cacheService = cacheService;
  }

  // ✅ FIX: Add missing findNearbyLocations method
  async findNearbyLocations(
    storeType: string,
    location: LocationInput,
    searchTerms: string[],
    maxDistance: number = 50,
    maxResults: number = 5
  ): Promise<StoreLocationCache[]> {
    const cacheKey = this.cacheService.generateKey(
      `${storeType}_locations`,
      location.latitude.toFixed(3),
      location.longitude.toFixed(3)
    );

    const cached = this.cacheService.get<StoreLocationCache[]>(cacheKey);
    if (cached) {
      console.log(`📍 Using cached ${storeType} locations`);
      return cached;
    }

    console.log(`🗺️ Searching for nearby ${storeType} locations...`);
    const foundLocations: StoreLocationCache[] = [];

    for (const searchTerm of searchTerms) {
      try {
        const locations = await this.searchLocationsByTerm(searchTerm, location, maxDistance);
        foundLocations.push(...locations);
      } catch (error: any) {
        console.warn(`Failed to search for ${searchTerm}:`, error.message);
      }
    }

    // Remove duplicates and sort by distance
    const uniqueLocations = this.removeDuplicateLocations(foundLocations);
    const sortedLocations = this.sortLocationsByDistance(uniqueLocations, location).slice(0, maxResults);

    console.log(`✅ Found ${sortedLocations.length} unique ${storeType} locations`);
    this.cacheService.set(cacheKey, sortedLocations, this.STORE_LOCATION_TTL);

    return sortedLocations;
  }

  // ✅ FIX: Add missing getFallbackLocations method
  async getFallbackLocations(
    storeType: string,
    location: LocationInput
  ): Promise<StoreLocationCache[]> {
    // Define fallback locations for different store types
    const fallbackMaps: { [key: string]: StoreLocationCache[] } = {
      amazon: [
        { address: "Amazon Fulfillment Center - Mississauga, ON", latitude: 43.6532, longitude: -79.3832 },
        { address: "Amazon Fulfillment Center - Richmond, BC", latitude: 49.2827, longitude: -123.1207 },
        { address: "Amazon Fulfillment Center - Montreal, QC", latitude: 45.5017, longitude: -73.5673 },
        { address: "Amazon Fulfillment Center - Calgary, AB", latitude: 51.0447, longitude: -114.0719 },
        { address: "Amazon Fulfillment Center - Ottawa, ON", latitude: 45.4215, longitude: -75.6972 },
      ],
      hardware: [
        { address: "Home Depot - Toronto, ON", latitude: 43.6532, longitude: -79.3832 },
        { address: "Canadian Tire - Vancouver, BC", latitude: 49.2827, longitude: -123.1207 },
        { address: "Rona - Montreal, QC", latitude: 45.5017, longitude: -73.5673 },
      ]
    };

    const fallbackLocations = fallbackMaps[storeType] || [];
    return this.sortLocationsByDistance(fallbackLocations, location).slice(0, 1);
  }

  /**
   * Find specific store location with coordinates
   */
  async findStoreLocation(
    storeName: string,
    userLocation: LocationInput,
    itemName?: string
  ): Promise<StoreLocationCache | null> {
    
    const cacheKey = this.cacheService.generateKey(
      "store_location",
      this.cleanStoreName(storeName),
      userLocation.latitude.toFixed(3),
      userLocation.longitude.toFixed(3)
    );

    // Check cache first
    const cached = this.cacheService.get<StoreLocationCache>(cacheKey);
    if (cached) {
      console.log(`📍 Using cached location for: ${storeName}`);
      return cached;
    }

    console.log(`🗺️ Finding location for store: ${storeName}`);

    try {
      // Try multiple search strategies
      const searchQueries = this.generateSearchQueries(storeName, userLocation, itemName);
      
      for (const query of searchQueries) {
        console.log(`🔍 Trying search query: ${query}`);
        
        const location = await this.searchStoreLocation(query, userLocation);
        if (location) {
          // Cache the successful result
          this.cacheService.set(cacheKey, location, this.STORE_LOCATION_TTL);
          console.log(`✅ Found location for ${storeName}:`, location);
          return location;
        }
      }

      console.log(`❌ No location found for store: ${storeName}`);
      return null;

    } catch (error: any) {
      console.error(`❌ Error finding location for ${storeName}:`, error.message);
      return null;
    }
  }

  // ✅ FIX: Make calculateDistance public (was private)
  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 3959; // Earth's radius in miles
    const dLat = this.deg2rad(lat2 - lat1);
    const dLon = this.deg2rad(lon2 - lon1);
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(this.deg2rad(lat1)) * Math.cos(this.deg2rad(lat2)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  // Add missing private helper methods that are referenced above
  private async searchLocationsByTerm(
    searchTerm: string,
    location: LocationInput,
    maxDistance: number
  ): Promise<StoreLocationCache[]> {
    
    const searchParams = {
      engine: "google_maps",
      type: "search",
      q: searchTerm,
      ll: `@${location.latitude},${location.longitude},15z`,
      api_key: this.apiKey,
    };

    const response = await this.apiService.get("https://serpapi.com/search", searchParams);

    if (!response.data?.local_results) {
      return [];
    }

    const locations: StoreLocationCache[] = [];
    for (const place of response.data.local_results.slice(0, 2)) {
      if (place.gps_coordinates) {
        const distance = this.calculateDistance(
          location.latitude,
          location.longitude,
          place.gps_coordinates.latitude,
          place.gps_coordinates.longitude
        );

        if (distance <= maxDistance) {
          locations.push({
            address: place.address || place.title || "Location",
            latitude: place.gps_coordinates.latitude,
            longitude: place.gps_coordinates.longitude,
            distance,
            phone: place.phone || undefined,
          });
        }
      }
    }

    return locations;
  }

  private removeDuplicateLocations(locations: StoreLocationCache[]): StoreLocationCache[] {
    return locations.filter((location, index, array) => {
      return !array.slice(0, index).some(existing => 
        Math.abs(existing.latitude - location.latitude) < 0.01 &&
        Math.abs(existing.longitude - location.longitude) < 0.01
      );
    });
  }

  private sortLocationsByDistance(
    locations: StoreLocationCache[],
    userLocation: LocationInput
  ): StoreLocationCache[] {
    return locations
      .map(loc => ({
        ...loc,
        distance: this.calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          loc.latitude,
          loc.longitude
        )
      }))
      .sort((a, b) => (a.distance || 0) - (b.distance || 0));
  }

  private deg2rad(deg: number): number {
    return deg * (Math.PI/180);
  }

  private generateSearchQueries(
    storeName: string, 
    userLocation: LocationInput, 
    itemName?: string
  ): string[] {
    const cleanName = this.cleanStoreName(storeName);
    const queries: string[] = [];

    // Basic store name
    queries.push(cleanName);
    
    // Store name with "store"
    queries.push(`${cleanName} store`);
    
    // Store name with location context
    const nearbyCity = this.getNearbyCity(userLocation);
    if (nearbyCity) {
      queries.push(`${cleanName} ${nearbyCity}`);
      queries.push(`${cleanName} store ${nearbyCity}`);
    }

    // Store name with item context (if provided)
    if (itemName) {
      const itemCategory = this.getItemCategory(itemName);
      if (itemCategory) {
        queries.push(`${cleanName} ${itemCategory}`);
      }
    }

    // Alternative store names
    const alternatives = this.getAlternativeStoreNames(cleanName);
    queries.push(...alternatives);

    return [...new Set(queries)]; // Remove duplicates
  }

  private async searchStoreLocation(
    query: string,
    userLocation: LocationInput
  ): Promise<StoreLocationCache | null> {
    
    const searchParams = {
      engine: "google_maps",
      type: "search",
      q: query,
      ll: `@${userLocation.latitude},${userLocation.longitude},15z`,
      api_key: this.apiKey,
    };

    const response = await this.apiService.get("https://serpapi.com/search", searchParams);

    if (response.data?.local_results?.length > 0) {
      // Find the best matching result
      const bestMatch = this.findBestStoreMatch(response.data.local_results, query);
      
      if (bestMatch && bestMatch.gps_coordinates) {
        const distance = this.calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          bestMatch.gps_coordinates.latitude,
          bestMatch.gps_coordinates.longitude
        );

        return {
          address: bestMatch.address || bestMatch.title || "Address not available",
          latitude: bestMatch.gps_coordinates.latitude,
          longitude: bestMatch.gps_coordinates.longitude,
          distance,
          phone: bestMatch.phone || undefined,
        };
      }
    }

    return null;
  }

  private findBestStoreMatch(results: any[], originalQuery: string): any | null {
    if (!results || results.length === 0) return null;

    const queryWords = originalQuery.toLowerCase().split(/\s+/);
    
    // Score each result based on title match
    const scoredResults = results.map(result => {
      const title = (result.title || "").toLowerCase();
      let score = 0;

      // Exact match gets highest score
      if (title.includes(originalQuery.toLowerCase())) {
        score += 100;
      }

      // Partial word matches
      queryWords.forEach(word => {
        if (title.includes(word)) {
          score += 10;
        }
      });

      // Prefer results with coordinates
      if (result.gps_coordinates) {
        score += 5;
      }

      // Prefer results with address
      if (result.address) {
        score += 3;
      }

      return { ...result, score };
    });

    // Sort by score and return best match
    scoredResults.sort((a, b) => b.score - a.score);
    
    const bestMatch = scoredResults[0];
    console.log(`🎯 Best match for "${originalQuery}":`, {
      title: bestMatch.title,
      score: bestMatch.score,
      hasCoordinates: !!bestMatch.gps_coordinates
    });

    return bestMatch.score > 0 ? bestMatch : null;
  }

  private cleanStoreName(storeName: string): string {
    return storeName
      .replace(/\s+(CA|Canada|Inc|Ltd|Limited|Corp|Corporation)$/i, "")
      .replace(/\s*-\s*.*$/, "") // Remove everything after dash
      .replace(/[^\w\s]/g, " ")  // Replace special chars with space
      .replace(/\s+/g, " ")      // Normalize spaces
      .trim();
  }

  private getAlternativeStoreNames(storeName: string): string[] {
    const alternatives: string[] = [];
    const name = storeName.toLowerCase();

    // Common store name variations
    const variations: { [key: string]: string[] } = {
      "home depot": ["the home depot", "home depot canada"],
      "canadian tire": ["canadian tire corporation", "crappy tire"], // common nickname
      "walmart": ["wal-mart", "walmart canada"],
      "costco": ["costco wholesale"],
      "best buy": ["best buy canada", "future shop"], // Future Shop was acquired by Best Buy
      "loblaws": ["loblaws companies", "superstore"],
      "rona": ["rona inc", "rona home improvement"],
      "princess auto": ["princess auto ltd"],
      "harbor freight": ["harbor freight tools"],
    };

    // Add variations if store matches
    for (const [key, vars] of Object.entries(variations)) {
      if (name.includes(key)) {
        alternatives.push(...vars);
      }
    }

    return alternatives;
  }

  

  private getNearbyCity(location: LocationInput): string | null {
    // Toronto area
    if (location.latitude >= 43.6 && location.latitude <= 43.8 && 
        location.longitude >= -79.5 && location.longitude <= -79.2) {
      return "Toronto ON";
    }
    
    // Vancouver area
    if (location.latitude >= 49.2 && location.latitude <= 49.3 && 
        location.longitude >= -123.2 && location.longitude <= -123.0) {
      return "Vancouver BC";
    }
    
    // Montreal area
    if (location.latitude >= 45.4 && location.latitude <= 45.6 && 
        location.longitude >= -73.8 && location.longitude <= -73.5) {
      return "Montreal QC";
    }

    // Calgary area
    if (location.latitude >= 51.0 && location.latitude <= 51.1 && 
        location.longitude >= -114.2 && location.longitude <= -114.0) {
      return "Calgary AB";
    }

    return null;
  }

  private getItemCategory(itemName: string): string | null {
    const name = itemName.toLowerCase();
    
    if (name.includes("hammer") || name.includes("drill") || name.includes("tool")) {
      return "hardware";
    }
    if (name.includes("phone") || name.includes("laptop") || name.includes("electronics")) {
      return "electronics";
    }
    if (name.includes("tire") || name.includes("battery") || name.includes("automotive")) {
      return "automotive";
    }
    if (name.includes("groceries") || name.includes("food")) {
      return "grocery";
    }

    return null;
  }

  async findStoresInArea(
    storeNames: string[],
    userLocation: LocationInput,
    itemName?: string
  ): Promise<Map<string, StoreLocationCache | null>> {
    const locationMap = new Map<string, StoreLocationCache | null>();
    
    console.log(`📍 Finding locations for ${storeNames.length} stores...`);
    
    // Process stores with some concurrency but not too much to avoid rate limits
    const concurrencyLimit = 2;
    const chunks = this.chunkArray(storeNames, concurrencyLimit);
    
    for (const chunk of chunks) {
      const promises = chunk.map(async (storeName) => {
        const location = await this.findStoreLocation(storeName, userLocation, itemName);
        return { storeName, location };
      });
      
      const results = await Promise.all(promises);
      results.forEach(({ storeName, location }) => {
        locationMap.set(storeName, location);
      });
    }
    
    console.log(`✅ Found locations for ${Array.from(locationMap.values()).filter(l => l !== null).length}/${storeNames.length} stores`);
    return locationMap;
  }

  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }
}