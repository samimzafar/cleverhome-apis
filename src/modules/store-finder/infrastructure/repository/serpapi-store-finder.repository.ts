// src/modules/store-finder/infrastructure/repository/serpapi-store-finder.repository.ts

import { StoreFinderRepository } from "../../domain/repositories/store-finder.repository";
import { SearchResult } from "../../domain/entities/search-result.entity";
import { LocationInput, SearchRequestParams } from "../types/common.types";
import { CacheService } from "../services/cache.service";
import { StoreLocationService } from "../services/location.service";
import { AmazonLinkGeneratorService } from "../services/amazon-link-generator.service";
import { ShoppingSearchService } from "../services/shopping-search.service";
import { APP_CONSTANTS } from "../../../../constants/AppConstant/app.constants";

export class SerpApiStoreFinderRepository implements StoreFinderRepository {
  private cacheService: CacheService;
  private storeLocationService: StoreLocationService;
  private amazonLinkService: AmazonLinkGeneratorService;
  private shoppingSearchService: ShoppingSearchService;

  constructor() {
    // Validate API key
    if (!APP_CONSTANTS.SERPAPI_API_KEY) {
      throw new Error('SERPAPI_API_KEY is required but not found in APP_CONSTANTS');
    }

    // Initialize services
    this.cacheService = new CacheService();
    this.storeLocationService = new StoreLocationService(APP_CONSTANTS.SERPAPI_API_KEY, this.cacheService);
    this.amazonLinkService = new AmazonLinkGeneratorService(APP_CONSTANTS.SERPAPI_API_KEY, this.cacheService);
    this.shoppingSearchService = new ShoppingSearchService(
      APP_CONSTANTS.SERPAPI_API_KEY,
      this.cacheService,
      this.storeLocationService,
      this.amazonLinkService
    );

    console.log("✅ SerpApiStoreFinderRepository initialized with modular services");
  }

  /**
   * Main method: Find stores with real locations + Amazon product links
   */
  async findStoresWithItem(
    itemName: string,
    location: LocationInput,
    radius: number = 25
  ): Promise<SearchResult> {
    console.log("🛒 Starting enhanced store search:", {
      itemName,
      location: `${location.latitude}, ${location.longitude}`,
      radius,
      approach: "Real stores + Amazon links"
    });

    // Validate inputs
    this.validateInputs(itemName, location, radius);

    const params: SearchRequestParams = {
      itemName: itemName.trim(),
      location,
      radius,
    };

    try {
      // Use the shopping search service which handles everything
      const result = await this.shoppingSearchService.searchStoresWithItem(params);

      console.log("🎉 Enhanced store search completed:", {
        itemName: result.itemName,
        storesFound: result.results.length,
        storesWithLocations: result.results.filter(r => r.store.latitude && r.store.longitude).length,
        storesWithAmazonLinks: result.results.filter(r => r.productUrl).length,
        fromCache: result.fromCache || false,
      });

      return result;

    } catch (error: any) {
      console.error("❌ Enhanced store search failed:", error.message);
      throw new Error(`Store search failed: ${error.message}`);
    }
  }

  /**
   * Alternative method using Google Shopping (same implementation for now)
   */
  async findStoresWithItemUsingGoogleShopping(
    itemName: string,
    location: LocationInput,
    radius: number = 25
  ): Promise<SearchResult> {
    // Same implementation since we're using Google Shopping
    return this.findStoresWithItem(itemName, location, radius);
  }

  /**
   * Search multiple store types/categories
   */
  async searchWithMultipleCategories(
    itemName: string,
    location: LocationInput,
    radius: number = 25,
    categories: string[] = ["hardware", "electronics", "department"]
  ): Promise<SearchResult[]> {
    console.log(`🔀 Multi-category search for: ${itemName}`, categories);

    const results: SearchResult[] = [];

    for (const category of categories) {
      try {
        // Modify search query to include category
        const categoryQuery = `${itemName} ${category}`;
        const result = await this.findStoresWithItem(categoryQuery, location, radius);
        
        if (result.results.length > 0) {
          results.push(result);
        }
      } catch (error) {
        console.warn(`Failed to search ${category} category:`, error);
      }
    }

    console.log(`✅ Multi-category search completed: ${results.length} categories with results`);
    return results;
  }

  /**
   * Find specific store location
   */
  async findSpecificStore(
    storeName: string,
    itemName: string,
    location: LocationInput
  ): Promise<SearchResult> {
    console.log(`🏪 Finding specific store: ${storeName} for ${itemName}`);

    try {
      // Find the store location
      const storeLocation = await this.storeLocationService.findStoreLocation(
        storeName,
        location,
        itemName
      );

      if (!storeLocation) {
        console.log(`❌ Store not found: ${storeName}`);
        return this.createEmptyResult(itemName, location);
      }

      // Generate Amazon link for the item
      const amazonLink = await this.amazonLinkService.generateAmazonLink(itemName);

      // Create store result
      const store = {
        id: this.generateStoreId(storeName),
        name: storeName,
        address: storeLocation.address,
        phone: storeLocation.phone,
        latitude: storeLocation.latitude,
        longitude: storeLocation.longitude,
        description: `${storeName} - ${itemName}`,
      };

      const itemPrice = {
        id: `${store.id}_${itemName.replace(/\s+/g, "_")}`,
        itemName,
        price: 0, // Price unknown for specific store search
        currency: "CAD",
        availability: true,
        store,
        distance: storeLocation.distance,
        lastUpdated: new Date(),
        productUrl: amazonLink,
      };

      return {
        itemName,
        searchLocation: {
          latitude: location.latitude,
          longitude: location.longitude,
          radius: 0,
          area: `specific_${storeName.toLowerCase().replace(/\s+/g, "_")}`,
        },
        results: [itemPrice],
        searchedAt: new Date(),
        cacheKey: this.cacheService.generateKey("specific_store", storeName, itemName),
      };

    } catch (error: any) {
      console.error(`❌ Failed to find specific store ${storeName}:`, error.message);
      throw error;
    }
  }

  /**
   * Test Amazon link generation
   */
  async testAmazonLinkGeneration(itemName: string): Promise<string | undefined> {
    console.log(`🧪 Testing Amazon link generation for: ${itemName}`);
    return this.amazonLinkService.generateAmazonLink(itemName);
  }

  /**
   * Test store location finding
   */
  async testStoreLocationFinding(
    storeName: string,
    location: LocationInput
  ): Promise<any> {
    console.log(`🧪 Testing store location finding for: ${storeName}`);
    return this.storeLocationService.findStoreLocation(storeName, location);
  }

  // Legacy interface methods
  getCachedResult(cacheKey: string): SearchResult | null {
    return this.cacheService.get<SearchResult>(cacheKey);
  }

  setCachedResult(cacheKey: string, result: SearchResult): void {
    this.cacheService.set(cacheKey, result);
  }

  getCacheStats() {
    return this.cacheService.getStats();
  }

  clearCache(): void {
    this.cacheService.flush();
    console.log("🧹 Cache cleared");
  }

  // Private helper methods
  private validateInputs(itemName: string, location: LocationInput, radius: number): void {
    if (!itemName?.trim()) {
      throw new Error('Item name is required');
    }
    if (itemName.length > 100) {
      throw new Error('Item name must be less than 100 characters');
    }
    if (location.latitude < -90 || location.latitude > 90) {
      throw new Error('Latitude must be between -90 and 90');
    }
    if (location.longitude < -180 || location.longitude > 180) {
      throw new Error('Longitude must be between -180 and 180');
    }
    if (radius < 1 || radius > 100) {
      throw new Error('Radius must be between 1 and 100 miles');
    }
  }

  private generateStoreId(storeName: string): string {
    return storeName.toLowerCase().replace(/[^\w]/g, "_");
  }

  private createEmptyResult(itemName: string, location: LocationInput): SearchResult {
    return {
      itemName,
      searchLocation: {
        latitude: location.latitude,
        longitude: location.longitude,
        radius: 0,
        area: "empty_result",
      },
      results: [],
      searchedAt: new Date(),
      cacheKey: this.cacheService.generateKey("empty", itemName),
    };
  }
}