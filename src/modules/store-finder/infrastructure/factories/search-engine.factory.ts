import { BaseSearchEngine } from "../engines/base-search-engine";
import { AmazonSearchEngine } from "../engines/amazon-search-engine";
import { SearchEngineConfig } from "../types/common.types";
import { CacheService } from "../services/cache.service";

export enum SearchEngineType {
  AMAZON = "amazon",
  GOOGLE_SHOPPING = "google_shopping",
}

export class SearchEngineFactory {
  static create(
    type: SearchEngineType,
    config: SearchEngineConfig,
    cacheService: CacheService
  ): BaseSearchEngine {
    switch (type) {
      case SearchEngineType.AMAZON:
        return new AmazonSearchEngine(config, cacheService);
      case SearchEngineType.GOOGLE_SHOPPING:
        // For now, just return Amazon engine - you can implement Google Shopping later
        return new AmazonSearchEngine(config, cacheService);
      default:
        throw new Error(`Unknown search engine type: ${type}`);
    }
  }
}