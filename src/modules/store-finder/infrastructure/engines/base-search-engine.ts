import { SearchResult } from "../../domain/entities/search-result.entity";
import { ItemPrice } from "../../domain/entities/item-price.entity";
import { SearchRequestParams, SearchEngineConfig, LocationInput } from "../types/common.types";
import { ApiService } from "../services/api.service";
import { CacheService } from "../services/cache.service";
import { ValidationService } from "../services/validation.service";
import { ErrorHandlerService } from "../services/error-handler.service";

export abstract class BaseSearchEngine {
  protected apiService: ApiService;
  protected cacheService: CacheService;
  protected config: SearchEngineConfig;
  protected engineName: string;

  constructor(
    engineName: string,
    config: SearchEngineConfig,
    cacheService: CacheService
  ) {
    this.engineName = engineName;
    this.config = config;
    this.apiService = new ApiService(config.timeout);
    this.cacheService = cacheService;
  }

  async search(params: SearchRequestParams): Promise<SearchResult> {
    // Validate input parameters
    ValidationService.validateSearchParams(params);

    // Generate cache key
    const cacheKey = this.generateCacheKey(params);
    
    // Check cache first
    const cachedResult = this.getCachedResult(cacheKey);
    if (cachedResult) {
      console.log(`🎉 Cache HIT for ${this.engineName}! Returning cached data`);
      return { ...cachedResult, fromCache: true };
    }

    console.log(`❌ Cache MISS for ${this.engineName}! Making API call`);

    try {
      // Perform the actual search
      const searchResult = await this.performSearch(params, cacheKey);
      
      // Cache the result
      this.cacheResult(cacheKey, searchResult);
      
      return searchResult;
    } catch (error: any) {
      ErrorHandlerService.handleApiError(error, this.engineName);
    }
  }

  protected abstract performSearch(params: SearchRequestParams, cacheKey: string): Promise<SearchResult>;
  protected abstract generateCacheKey(params: SearchRequestParams): string;
  protected abstract parsePrice(priceString: string): number;
  protected abstract extractCurrency(priceString: string): string | null;

  protected getCachedResult(cacheKey: string): SearchResult | null {
    return this.cacheService.get<SearchResult>(cacheKey);
  }

  protected cacheResult(cacheKey: string, result: SearchResult): void {
    this.cacheService.set(cacheKey, result);
  }

  protected logQualityMetrics(results: ItemPrice[]): void {
    const metrics = {
      totalResults: results.length,
      withProductUrls: results.filter(r => r.productUrl).length,
      withProductIds: results.filter(r => r.productId).length,
      withValidPrices: results.filter(r => r.price > 0).length,
      withCoordinates: results.filter(r => r.store.latitude && r.store.longitude).length,
      averagePrice: results.length > 0 ? 
        (results.reduce((sum, r) => sum + r.price, 0) / results.length).toFixed(2) : 0,
    };

    console.log(`📊 ${this.engineName} Quality Metrics:`, {
      withProductUrls: `${metrics.withProductUrls}/${metrics.totalResults}`,
      withProductIds: `${metrics.withProductIds}/${metrics.totalResults}`,
      withValidPrices: `${metrics.withValidPrices}/${metrics.totalResults}`,
      withCoordinates: `${metrics.withCoordinates}/${metrics.totalResults}`,
      averagePrice: metrics.averagePrice,
    });
  }

  protected truncateUrl(url: string, maxLength: number = 60): string {
    return url.length > maxLength ? url.substring(0, maxLength) + "..." : url;
  }

  protected extractDomain(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return "Invalid URL";
    }
  }
}
