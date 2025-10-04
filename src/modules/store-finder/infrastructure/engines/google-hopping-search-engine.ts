// ====================================================================================
// 1. FIX: Update imports in google-shopping-search-engine.ts
// ====================================================================================

// src/modules/store-finder/infrastructure/engines/google-shopping-search-engine.ts
import { BaseSearchEngine } from "./base-search-engine";
import { SearchResult } from "../../domain/entities/search-result.entity";
import { ItemPrice } from "../../domain/entities/item-price.entity";
import { Store } from "../../domain/entities/store.entity";
// ✅ FIX: Add missing imports
import { SearchRequestParams, SearchEngineConfig, LocationInput, StoreLocationCache } from "../types/common.types";
import { CacheService } from "../services/cache.service";
// ✅ FIX: Import from correct location service
import { StoreLocationService } from "../services/location.service";

export class GoogleShoppingSearchEngine extends BaseSearchEngine {
  private locationService: StoreLocationService;

  constructor(config: SearchEngineConfig, cacheService: CacheService) {
    super("Google Shopping", config, cacheService);
    this.locationService = new StoreLocationService(config.apiKey, cacheService);
  }

  // ✅ FIX: Use SearchRequestParams instead of SearchParams
  protected async performSearch(params: SearchRequestParams, cacheKey: string): Promise<SearchResult> {
    const locationString = await this.getNearestSupportedLocation(params.location);
    
    const searchParams = {
      engine: "google_shopping",
      q: params.itemName,
      location: locationString,
      api_key: this.config.apiKey,
      gl: "ca",
      hl: "en",
      direct_link: "true",
      num: this.config.maxResults,
    };

    console.log("📡 Making Google Shopping API call:", this.apiService.hideApiKey(searchParams));

    const response = await this.apiService.get("https://serpapi.com/search", searchParams);

    if (response.data?.error) {
      throw new Error(`Google Shopping API error: ${response.data.error}`);
    }

    return this.parseGoogleShoppingResponse(response.data, params, cacheKey);
  }

  private async parseGoogleShoppingResponse(
    response: any,
    params: SearchRequestParams,
    cacheKey: string
  ): Promise<SearchResult> {
    const results: ItemPrice[] = [];

    if (response.shopping_results?.length) {
      for (let index = 0; index < Math.min(response.shopping_results.length, this.config.maxResults); index++) {
        const item = response.shopping_results[index];
        
        // ✅ FIX: Properly type the store location
        const storeLocation: StoreLocationCache | null = await this.getStoreLocation(item.source, params.location);
        
        const store: Store = {
          id: item.source || `store_${index}`,
          name: item.source || "Unknown Store",
          address: storeLocation?.address || "Address not available",
          website: this.getStoreWebsite(item.source),
          latitude: storeLocation?.latitude,
          longitude: storeLocation?.longitude,
          image: item.thumbnail,
          description: item.title,
        };

        const distance = storeLocation ? 
          this.locationService.calculateDistance(
            params.location.latitude,
            params.location.longitude,
            storeLocation.latitude,
            storeLocation.longitude
          ) : undefined;

        const itemPrice: ItemPrice = {
          id: `${item.source}_${index}`,
          itemName: params.itemName,
          price: this.parsePrice(item.price),
          currency: this.extractCurrency(item.price) || "CAD",
          availability: true,
          store,
          distance,
          lastUpdated: new Date(),
          productUrl: this.getProductUrl(item),
          productId: item.product_id,
          thumbnail: item.thumbnail,
        };

        results.push(itemPrice);
      }
    }

    // Sort by distance
    this.sortResultsByDistance(results);
    this.logQualityMetrics(results);

    return {
      itemName: params.itemName,
      searchLocation: {
        latitude: params.location.latitude,
        longitude: params.location.longitude,
        radius: params.radius,
        // ✅ FIX: Use helper method instead of locationService.generateAreaIdentifier
        area: this.generateAreaIdentifier(params.location.latitude, params.location.longitude),
      },
      results,
      searchedAt: new Date(),
      cacheKey,
    };
  }

  private async getNearestSupportedLocation(location: LocationInput): Promise<string> {
    // For Canada, use major cities that Google Shopping supports
    const { latitude, longitude } = location;
    
    // Toronto area
    if (latitude >= 43.6 && latitude <= 43.8 && longitude >= -79.5 && longitude <= -79.2) {
      return "Toronto, Ontario, Canada";
    }
    
    // Vancouver area
    if (latitude >= 49.2 && latitude <= 49.3 && longitude >= -123.2 && longitude <= -123.0) {
      return "Vancouver, British Columbia, Canada";
    }
    
    // Montreal area
    if (latitude >= 45.4 && latitude <= 45.6 && longitude >= -73.8 && longitude <= -73.5) {
      return "Montreal, Quebec, Canada";
    }
    
    // Calgary area
    if (latitude >= 51.0 && latitude <= 51.1 && longitude >= -114.2 && longitude <= -114.0) {
      return "Calgary, Alberta, Canada";
    }
    
    // Default to Canada for other locations
    return "Canada";
  }

  // ✅ FIX: Return proper type instead of null
  private async getStoreLocation(storeName: string, userLocation: LocationInput): Promise<StoreLocationCache | null> {
    // Use the store location service to find the store
    return this.locationService.findStoreLocation(storeName, userLocation);
  }

  private getStoreWebsite(storeName: string): string | undefined {
    const websites: { [key: string]: string } = {
      "Amazon": "https://www.amazon.ca",
      "Best Buy": "https://www.bestbuy.ca",
      "Walmart": "https://www.walmart.ca",
      "eBay": "https://www.ebay.ca",
      "Home Depot": "https://www.homedepot.ca",
      "Canadian Tire": "https://www.canadiantire.ca",
      "Costco": "https://www.costco.ca",
      "Staples": "https://www.staples.ca",
    };
    
    for (const [key, website] of Object.entries(websites)) {
      if (storeName?.toLowerCase().includes(key.toLowerCase())) {
        return website;
      }
    }
    return undefined;
  }

  private getProductUrl(item: any): string | undefined {
    return item.link || item.product_link || undefined;
  }

  private sortResultsByDistance(results: ItemPrice[]): void {
    results.sort((a, b) => (a.distance || 999) - (b.distance || 999));
  }

  // ✅ FIX: Add helper method for area identifier
  private generateAreaIdentifier(latitude: number, longitude: number): string {
    const roundedLat = Math.round(latitude * 100) / 100;
    const roundedLng = Math.round(longitude * 100) / 100;
    return `area_${roundedLat}_${roundedLng}`;
  }

  protected generateCacheKey(params: SearchRequestParams): string {
    const normalizedItemName = params.itemName
      .toLowerCase()
      .replace(/[^\w\s]/gi, "")
      .replace(/\s+/g, "_");
    const areaId = this.generateAreaIdentifier(params.location.latitude, params.location.longitude);
    return this.cacheService.generateKey("google_shopping", normalizedItemName, areaId, params.radius);
  }

  protected parsePrice(priceString: string): number {
    if (!priceString) return 0;
    const cleanPrice = priceString.replace(/[^\d.,]/g, "");
    const match = cleanPrice.match(/[\d,]+\.?\d*/);
    return match ? parseFloat(match[0].replace(/,/g, "")) : 0;
  }

  protected extractCurrency(priceString: string): string | null {
    if (!priceString) return null;
    if (priceString.includes("CAD")) return "CAD";
    if (priceString.includes("USD")) return "USD";
    if (priceString.includes("$")) return "CAD";
    return null;
  }
}


