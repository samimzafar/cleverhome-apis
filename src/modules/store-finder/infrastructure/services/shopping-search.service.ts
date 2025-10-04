// src/modules/store-finder/infrastructure/services/shopping-search.service.ts

import { ApiService } from "./api.service";
import { CacheService } from "./cache.service";
import { StoreLocationService } from "./location.service";
import { AmazonLinkGeneratorService } from "./amazon-link-generator.service";
import { SearchResult } from "../../domain/entities/search-result.entity";
import { ItemPrice } from "../../domain/entities/item-price.entity";
import { Store } from "../../domain/entities/store.entity";
import { SearchRequestParams, LocationInput } from "../types/common.types";

interface GoogleShoppingResult {
  title: string;
  source: string;
  price: string;
  link?: string;
  product_id?: string;
  thumbnail?: string;
  rating?: number;
  reviews?: string;
}

export class ShoppingSearchService {
  private apiService: ApiService;
  private cacheService: CacheService;
  private storeLocationService: StoreLocationService;
  private amazonLinkService: AmazonLinkGeneratorService;
  private readonly apiKey: string;
  private readonly SHOPPING_CACHE_TTL = 2 * 60 * 60; // 2 hours

  constructor(
    apiKey: string,
    cacheService: CacheService,
    storeLocationService: StoreLocationService,
    amazonLinkService: AmazonLinkGeneratorService
  ) {
    this.apiKey = apiKey;
    this.apiService = new ApiService();
    this.cacheService = cacheService;
    this.storeLocationService = storeLocationService;
    this.amazonLinkService = amazonLinkService;
  }

  /**
   * Search for real stores that sell the item + Amazon links
   */
  async searchStoresWithItem(
    params: SearchRequestParams
  ): Promise<SearchResult> {
    const cacheKey = this.generateCacheKey(params);

    // Check cache first
    const cachedResult = this.cacheService.get<SearchResult>(cacheKey);
    if (cachedResult) {
      console.log("🎉 Cache HIT! Returning cached shopping data");
      return { ...cachedResult, fromCache: true };
    }

    console.log(
      "❌ Cache MISS! Searching for stores that sell:",
      params.itemName
    );

    try {
      // Step 1: Find stores that sell the item using Google Shopping
      const shoppingResults = await this.searchGoogleShopping(params);

      if (shoppingResults.length === 0) {
        console.log("⚠️ No stores found selling:", params.itemName);
        return this.createEmptyResult(params);
      }

      console.log(`📦 Found ${shoppingResults.length} stores selling the item`);

      // Step 2: Get store locations for all found stores
      const storeNames = [...new Set(shoppingResults.map((r) => r.source))];
      const storeLocations = await this.storeLocationService.findStoresInArea(
        storeNames,
        params.location,
        params.itemName
      );

      // Step 3: Generate shop-specific Amazon links for each store
      const shopAmazonLinks = await this.generateShopSpecificAmazonLinks(
        shoppingResults,
        params.itemName
      );

      // Step 4: Combine everything into final results
      const itemPrices = await this.combineResultsWithLocationsAndShopAmazonLinks(
        shoppingResults,
        storeLocations,
        shopAmazonLinks,
        params
      );

      // Step 5: Sort by distance and availability
      this.sortResults(itemPrices);

      const searchResult: SearchResult = {
        itemName: params.itemName,
        searchLocation: {
          latitude: params.location.latitude,
          longitude: params.location.longitude,
          radius: params.radius,
          area: this.generateAreaIdentifier(
            params.location.latitude,
            params.location.longitude
          ),
        },
        results: itemPrices,
        searchedAt: new Date(),
        cacheKey,
      };

      // Cache the result
      this.cacheService.set(cacheKey, searchResult, this.SHOPPING_CACHE_TTL);

      console.log(
        `✅ Successfully found ${itemPrices.length} stores with locations and Amazon links`
      );
      return searchResult;
    } catch (error: any) {
      console.error("❌ Shopping search failed:", error.message);
      throw new Error(`Shopping search failed: ${error.message}`);
    }
  }

  /**
   * Search Google Shopping for stores that sell the item
   */
  private async searchGoogleShopping(
    params: SearchRequestParams
  ): Promise<GoogleShoppingResult[]> {
    const locationString = await this.getNearestSupportedLocation(
      params.location
    );

    const searchParams = {
      engine: "google_shopping",
      q: params.itemName,
      location: locationString,
      api_key: this.apiKey,
      gl: "ca",
      hl: "en",
      num: 20, // Get more results to increase store variety
    };

    console.log(
      "📡 Searching Google Shopping:",
      this.apiService.hideApiKey(searchParams)
    );

    const response = await this.apiService.get(
      "https://serpapi.com/search",
      searchParams
    );

    if (response.data?.error) {
      throw new Error(`Google Shopping API error: ${response.data.error}`);
    }

    if (!response.data?.shopping_results) {
      console.log("⚠️ No shopping results found");
      return [];
    }

    console.log(
      `📊 Google Shopping returned ${response.data.shopping_results.length} results`
    );

    // Parse and filter results
    const results: GoogleShoppingResult[] = [];

    for (const item of response.data.shopping_results) {
      // Skip results without store names or prices
      if (!item.source || !item.price) {
        continue;
      }

      // Skip online-only stores (we want physical stores)
      if (this.isOnlineOnlyStore(item.source)) {
        continue;
      }

      results.push({
        title: item.title || params.itemName,
        source: this.cleanStoreName(item.source),
        price: item.price,
        link: item.link,
        product_id: item.product_id,
        thumbnail: item.thumbnail,
        rating: item.rating,
        reviews: item.reviews,
      });
    }

    // Remove duplicate stores (keep best price)
    const uniqueStores = this.deduplicateByStore(results);

    console.log(
      `🏪 Found ${uniqueStores.length} unique stores:`,
      uniqueStores.map((r) => `${r.source} ($${this.parsePrice(r.price)})`)
    );

    return uniqueStores;
  }

  /**
   * Generate shop-specific Amazon links for all stores
   */
  private async generateShopSpecificAmazonLinks(
    shoppingResults: GoogleShoppingResult[],
    itemName: string
  ): Promise<Map<string, string | null>> {
    console.log(`🔗 Generating shop-specific Amazon links for ${shoppingResults.length} stores...`);
    
    const shops = shoppingResults.map(result => ({
      shopName: result.source,
      itemName: itemName,
      description: result.title
    }));

    return await this.amazonLinkService.generateShopSpecificAmazonLinksInBulk(shops);
  }

  /**
   * Combine shopping results with store locations and shop-specific Amazon links
   */
  private async combineResultsWithLocationsAndShopAmazonLinks(
    shoppingResults: GoogleShoppingResult[],
    storeLocations: Map<string, any>,
    shopAmazonLinks: Map<string, string | null>,
    params: SearchRequestParams
  ): Promise<ItemPrice[]> {
    const itemPrices: ItemPrice[] = [];

    for (const [index, result] of shoppingResults.entries()) {
      const storeLocation = storeLocations.get(result.source);

      // ✅ FIRST: Check if store location exists (prevents null reference errors)
      if (!storeLocation) {
        console.log(`⚠️ Skipping ${result.source} - no location found`);
        continue;
      }

      // ✅ SECOND: Check if store is within radius (now safe to access .distance)
      if (storeLocation.distance && storeLocation.distance > params.radius) {
        console.log(
          `⚠️ Skipping ${result.source} - ${storeLocation.distance.toFixed(
            2
          )} miles exceeds ${params.radius} mile radius`
        );
        continue;
      }

      // Get shop-specific Amazon link
      const shopAmazonLinkKey = `${result.source}_${params.itemName}`;
      const shopAmazonLink = shopAmazonLinks.get(shopAmazonLinkKey);

      // Create store object with real location
      const store: Store = {
        id: this.generateStoreId(result.source),
        name: result.source,
        address: storeLocation.address,
        phone: storeLocation.phone,
        website: this.getStoreWebsite(result.source),
        latitude: storeLocation.latitude,
        longitude: storeLocation.longitude,
        image: result.thumbnail,
        description: `${result.source} - ${result.title}`,
      };

      // Create item price with shop-specific Amazon link (or null if not available)
      const itemPrice: ItemPrice = {
        id: `${this.generateStoreId(result.source)}_${index}`,
        itemName: params.itemName,
        price: this.parsePrice(result.price),
        currency: this.extractCurrency(result.price) || "CAD",
        availability: true, // Assume available if found in Google Shopping
        store: store,
        distance: storeLocation.distance,
        lastUpdated: new Date(),
        productUrl: shopAmazonLink === null ? null : shopAmazonLink, // ✅ Shop-specific Amazon link or null if not on Amazon
        productId: result.product_id,
        thumbnail: result.thumbnail,
      };

      console.log(`✅ Created ItemPrice for ${store.name}:`, {
        storeName: store.name,
        storeAddress: store.address,
        coordinates: `${store.latitude}, ${store.longitude}`,
        distance: itemPrice.distance
          ? `${itemPrice.distance.toFixed(2)} miles`
          : "Unknown",
        price: `$${itemPrice.price} ${itemPrice.currency}`,
        shopAmazonLinkKey: shopAmazonLinkKey,
        shopAmazonLink: shopAmazonLink === null ? "NULL (not on Amazon)" : shopAmazonLink === undefined ? "UNDEFINED (not checked)" : `Available: ${shopAmazonLink}`,
        productUrlInResponse: itemPrice.productUrl || "NOT SET",
      });

      itemPrices.push(itemPrice);
    }

    return itemPrices;
  }

  /**
   * Check if store is online-only (we want physical stores)
   */
  private isOnlineOnlyStore(storeName: string): boolean {
    const onlineStores = [
      "amazon",
      "ebay",
      "aliexpress",
      "wish",
      "overstock",
      "wayfair",
      "shopify",
      "etsy",
      "mercari",
      "poshmark",
    ];

    const name = storeName.toLowerCase();
    return onlineStores.some((online) => name.includes(online));
  }

  /**
   * Clean store name for consistency
   */
  private cleanStoreName(storeName: string): string {
    return storeName
      .replace(/\s+(CA|Canada|Inc|Ltd|Limited|Corp|Corporation)$/i, "")
      .replace(/\s*-\s*.*$/, "") // Remove everything after dash
      .trim();
  }

  /**
   * Remove duplicate stores, keeping the one with best price
   */
  private deduplicateByStore(
    results: GoogleShoppingResult[]
  ): GoogleShoppingResult[] {
    const storeMap = new Map<string, GoogleShoppingResult>();

    for (const result of results) {
      const existing = storeMap.get(result.source);

      if (!existing) {
        storeMap.set(result.source, result);
      } else {
        // Keep the one with lower price
        const currentPrice = this.parsePrice(result.price);
        const existingPrice = this.parsePrice(existing.price);

        if (currentPrice < existingPrice) {
          storeMap.set(result.source, result);
        }
      }
    }

    return Array.from(storeMap.values());
  }

  /**
   * Get store website URL
   */
  private getStoreWebsite(storeName: string): string | undefined {
    const websites: { [key: string]: string } = {
      "Home Depot": "https://www.homedepot.ca",
      "Canadian Tire": "https://www.canadiantire.ca",
      "Best Buy": "https://www.bestbuy.ca",
      Walmart: "https://www.walmart.ca",
      Costco: "https://www.costco.ca",
      Loblaws: "https://www.loblaws.ca",
      Rona: "https://www.rona.ca",
      "Princess Auto": "https://www.princessauto.com",
      Staples: "https://www.staples.ca",
      "Future Shop": "https://www.bestbuy.ca", // Acquired by Best Buy
    };

    // Try exact match first
    if (websites[storeName]) {
      return websites[storeName];
    }

    // Try partial matches
    for (const [key, website] of Object.entries(websites)) {
      if (storeName.toLowerCase().includes(key.toLowerCase())) {
        return website;
      }
    }

    return undefined;
  }

  /**
   * Generate unique store ID
   */
  private generateStoreId(storeName: string): string {
    return storeName.toLowerCase().replace(/[^\w]/g, "_");
  }

  /**
   * Parse price string to number
   */
  private parsePrice(priceString: string): number {
    if (!priceString) return 0;

    const cleanPrice = priceString.replace(/[^\d.,]/g, "");
    const match = cleanPrice.match(/[\d,]+\.?\d*/);
    return match ? parseFloat(match[0].replace(/,/g, "")) : 0;
  }

  /**
   * Extract currency from price string
   */
  private extractCurrency(priceString: string): string | null {
    if (!priceString) return null;
    if (priceString.includes("CAD") || priceString.includes("C$")) return "CAD";
    if (priceString.includes("USD") || priceString.includes("US$"))
      return "USD";
    if (priceString.includes("$")) return "CAD";
    return null;
  }

  /**
   * Sort results by distance and price
   */
  private sortResults(results: ItemPrice[]): void {
    results.sort((a, b) => {
      // Sort by distance first (closer stores first)
      if (a.distance !== undefined && b.distance !== undefined) {
        return a.distance - b.distance;
      }
      if (a.distance !== undefined) return -1;
      if (b.distance !== undefined) return 1;

      // Then by price (cheaper first)
      return a.price - b.price;
    });
  }

  /**
   * Get nearest supported location for Google Shopping
   */
  private async getNearestSupportedLocation(
    location: LocationInput
  ): Promise<string> {
    // For Canada, use major cities that Google Shopping supports
    const { latitude, longitude } = location;

    // Toronto area
    if (
      latitude >= 43.6 &&
      latitude <= 43.8 &&
      longitude >= -79.5 &&
      longitude <= -79.2
    ) {
      return "Toronto, Ontario, Canada";
    }

    // Vancouver area
    if (
      latitude >= 49.2 &&
      latitude <= 49.3 &&
      longitude >= -123.2 &&
      longitude <= -123.0
    ) {
      return "Vancouver, British Columbia, Canada";
    }

    // Montreal area
    if (
      latitude >= 45.4 &&
      latitude <= 45.6 &&
      longitude >= -73.8 &&
      longitude <= -73.5
    ) {
      return "Montreal, Quebec, Canada";
    }

    // Calgary area
    if (
      latitude >= 51.0 &&
      latitude <= 51.1 &&
      longitude >= -114.2 &&
      longitude <= -114.0
    ) {
      return "Calgary, Alberta, Canada";
    }

    // Default to Canada for other locations
    return "Canada";
  }

  /**
   * Generate area identifier for caching
   */
  private generateAreaIdentifier(latitude: number, longitude: number): string {
    const roundedLat = Math.round(latitude * 100) / 100;
    const roundedLng = Math.round(longitude * 100) / 100;
    return `area_${roundedLat}_${roundedLng}`;
  }

  /**
   * Generate cache key for search
   */
  private generateCacheKey(params: SearchRequestParams): string {
    const normalizedItemName = params.itemName
      .toLowerCase()
      .replace(/[^\w\s]/gi, "")
      .replace(/\s+/g, "_");

    const areaId = this.generateAreaIdentifier(
      params.location.latitude,
      params.location.longitude
    );
    return this.cacheService.generateKey(
      "shopping_search",
      normalizedItemName,
      areaId,
      params.radius
    );
  }

  /**
   * Create empty result when no stores found
   */
  private createEmptyResult(params: SearchRequestParams): SearchResult {
    return {
      itemName: params.itemName,
      searchLocation: {
        latitude: params.location.latitude,
        longitude: params.location.longitude,
        radius: params.radius,
        area: this.generateAreaIdentifier(
          params.location.latitude,
          params.location.longitude
        ),
      },
      results: [],
      searchedAt: new Date(),
      cacheKey: this.generateCacheKey(params),
    };
  }
}
