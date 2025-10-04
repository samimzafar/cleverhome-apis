import { BaseSearchEngine } from "./base-search-engine";
import { SearchResult } from "../../domain/entities/search-result.entity";
import { ItemPrice } from "../../domain/entities/item-price.entity";
import { Store } from "../../domain/entities/store.entity";
import { SearchRequestParams, SearchEngineConfig, StoreLocationCache, LocationInput } from "../types/common.types";
import { CacheService } from "../services/cache.service";
import { StoreLocationService } from "../services/location.service";

export class AmazonSearchEngine extends BaseSearchEngine {
  private locationService: StoreLocationService;

  constructor(config: SearchEngineConfig, cacheService: CacheService) {
    super("Amazon", config, cacheService);
    this.locationService = new StoreLocationService(config.apiKey, cacheService);
  }

  protected async performSearch(params: SearchRequestParams, cacheKey: string): Promise<SearchResult> {
    const amazonParams = {
      engine: "amazon",
      k: params.itemName,
      amazon_domain: "amazon.ca",
      api_key: this.config.apiKey,
      sort_by: "relevanceblender",
      page: 1,
      include_html: "false",
      device: "desktop",
      no_cache: "false",
    };

    console.log("📡 Making Amazon API call:", this.apiService.hideApiKey(amazonParams));

    const response = await this.apiService.get("https://serpapi.com/search", amazonParams);

    console.log("✅ Amazon API Response received:", {
      status: response.status,
      hasOrganicResults: !!response.data?.organic_results,
      resultsCount: response.data?.organic_results?.length || 0,
    });

    if (response.data?.error) {
      throw new Error(`Amazon API error: ${response.data.error}`);
    }

    return this.parseAmazonResponse(response.data, params, cacheKey);
  }

  private async parseAmazonResponse(
    response: any,
    params: SearchRequestParams,
    cacheKey: string
  ): Promise<SearchResult> {
    const results: ItemPrice[] = [];

    // Get nearby Amazon locations
    const amazonLocations = await this.getNearbyAmazonLocations(params.location);

    if (response.organic_results?.length) {
      for (let index = 0; index < Math.min(response.organic_results.length, this.config.maxResults); index++) {
        const item = response.organic_results[index];
        
        const productUrl = this.getValidatedAmazonProductUrl(item);
        if (!productUrl) continue;

        const amazonStore = await this.createAmazonStoreWithLocation(item, amazonLocations, params.location);
        
        const itemPrice: ItemPrice = {
          id: `amazon_${item.asin || `product_${index}`}`,
          itemName: params.itemName,
          price: this.parsePrice(item.price),
          currency: "CAD",
          availability: this.determineAvailability(item),
          store: amazonStore,
          distance: amazonStore.latitude && amazonStore.longitude ? 
            this.locationService.calculateDistance(
              params.location.latitude,
              params.location.longitude,
              amazonStore.latitude,
              amazonStore.longitude
            ) : undefined,
          lastUpdated: new Date(),
          productUrl,
          productId: item.asin,
          thumbnail: item.thumbnail,
        };

        results.push(itemPrice);
      }
    }

    // Sort by distance, then by price
    this.sortResults(results);
    this.logQualityMetrics(results);

    return {
      itemName: params.itemName,
      searchLocation: {
        latitude: params.location.latitude,
        longitude: params.location.longitude,
        radius: 0,
        area: "amazon_search",
      },
      results,
      searchedAt: new Date(),
      cacheKey,
    };
  }

  private async getNearbyAmazonLocations(location: LocationInput): Promise<StoreLocationCache[]> {
    const searchTerms = [
      "Amazon warehouse",
      "Amazon distribution center", 
      "Amazon pickup location",
      "Amazon locker",
      "Amazon fresh",
      "Whole Foods",
    ];

    try {
      const locations = await this.locationService.findNearbyLocations(
        "amazon",
        location,
        searchTerms,
        50, // max distance
        5   // max results
      );
      return locations;
    } catch (error) {
      console.warn("Failed to find Amazon locations, using fallback");
      return this.locationService.getFallbackLocations("amazon", location);
    }
  }

  private async createAmazonStoreWithLocation(
    item: any,
    amazonLocations: StoreLocationCache[],
    userLocation: LocationInput
  ): Promise<Store> {
    const closestLocation = amazonLocations[0];

    if (closestLocation) {
      return {
        id: "amazon_ca",
        name: "Amazon Canada",
        address: closestLocation.address,
        website: "https://www.amazon.ca",
        latitude: closestLocation.latitude,
        longitude: closestLocation.longitude,
        image: item.thumbnail,
        description: item.title || "Amazon Product",
      };
    }

    // Fallback without coordinates
    return {
      id: "amazon_ca",
      name: "Amazon Canada",
      address: "Amazon Distribution Center",
      website: "https://www.amazon.ca",
      image: item.thumbnail,
      description: item.title || "Amazon Product",
    };
  }

  private getValidatedAmazonProductUrl(item: any): string | undefined {
    // Strategy 1: Use direct link if valid
    if (item.link && this.isValidAmazonLink(item.link)) {
      return this.cleanAmazonUrl(item.link);
    }

    // Strategy 2: Construct from ASIN
    if (item.asin) {
      return `https://www.amazon.ca/dp/${item.asin}`;
    }

    // Strategy 3: Extract ASIN from URL
    const extractedAsin = this.extractAsinFromUrl(item.link);
    if (extractedAsin) {
      return `https://www.amazon.ca/dp/${extractedAsin}`;
    }

    return undefined;
  }

  private isValidAmazonLink(url: string): boolean {
    if (!url) return false;
    
    try {
      const hostname = new URL(url).hostname.toLowerCase();
      const amazonDomains = [
        "amazon.ca", "amazon.com", "amazon.co.uk", "amazon.de",
        "amazon.fr", "amazon.it", "amazon.es", "amazon.com.au",
        "amazon.in", "amazon.co.jp", "amazon.com.br"
      ];
      
      return amazonDomains.some(domain => 
        hostname === domain || hostname === `www.${domain}`
      );
    } catch {
      return false;
    }
  }

  private cleanAmazonUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      const essentialParams = ["tag", "keywords"];
      const cleanParams = new URLSearchParams();
      
      essentialParams.forEach(param => {
        if (urlObj.searchParams.has(param)) {
          cleanParams.set(param, urlObj.searchParams.get(param)!);
        }
      });
      
      urlObj.search = cleanParams.toString();
      return urlObj.toString();
    } catch {
      return url;
    }
  }

  private extractAsinFromUrl(url: string): string | null {
    if (!url) return null;
    
    const patterns = [
      /\/dp\/([A-Z0-9]{10})/,
      /\/product\/([A-Z0-9]{10})/,
      /\/gp\/product\/([A-Z0-9]{10})/,
      /asin=([A-Z0-9]{10})/i,
    ];
    
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match?.[1]) return match[1];
    }
    
    return null;
  }

  private determineAvailability(item: any): boolean {
    if (item.availability) {
      const availability = item.availability.toLowerCase();
      return !availability.includes('unavailable') && 
             !availability.includes('out of stock') &&
             !availability.includes('temporarily out');
    }
    return !!item.price;
  }

  private sortResults(results: ItemPrice[]): void {
    results.sort((a, b) => {
      // Sort by distance first, then by price
      if (a.distance !== undefined && b.distance !== undefined) {
        return a.distance - b.distance;
      }
      if (a.distance !== undefined) return -1;
      if (b.distance !== undefined) return 1;
      return a.price - b.price;
    });
  }

  protected generateCacheKey(params: SearchRequestParams): string {
    const normalizedItemName = params.itemName
      .toLowerCase()
      .replace(/[^\w\s]/gi, "")
      .replace(/\s+/g, "_");
    return this.cacheService.generateKey("amazon", normalizedItemName, "search", params.radius);
  }

  protected parsePrice(priceString: string): number {
    if (!priceString) return 0;

    const cleanPrice = priceString.replace(/[^\d.,]/g, "");
    let normalizedPrice = cleanPrice;
    
    const lastComma = cleanPrice.lastIndexOf(",");
    const lastPeriod = cleanPrice.lastIndexOf(".");
    
    if (lastComma > lastPeriod) {
      // European format
      normalizedPrice = cleanPrice.substring(0, lastComma).replace(/[.,]/g, "") + 
                       "." + cleanPrice.substring(lastComma + 1);
    } else {
      // North American format
      normalizedPrice = cleanPrice.replace(/,/g, "");
    }
    
    const price = parseFloat(normalizedPrice);
    return isNaN(price) ? 0 : price;
  }

  protected extractCurrency(priceString: string): string | null {
    if (!priceString) return null;
    if (priceString.includes("CAD") || priceString.includes("C$")) return "CAD";
    if (priceString.includes("USD") || priceString.includes("US$")) return "USD";
    if (priceString.includes("$")) return "CAD";
    if (priceString.includes("€")) return "EUR";
    if (priceString.includes("£")) return "GBP";
    return null;
  }
}
