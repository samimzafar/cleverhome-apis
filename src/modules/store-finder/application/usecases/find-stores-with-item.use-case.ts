// src/modules/store-finder/application/usecases/find-stores-with-item.use-case.ts
import { StoreFinderRepository } from '../../domain/repositories/store-finder.repository';
import { SearchResult } from '../../domain/entities/search-result.entity';
import { APP_CONSTANTS } from '../../../../constants/AppConstant/app.constants';

export interface FindStoresWithItemRequest {
  itemName: string;
  latitude: number;
  longitude: number;
  radius?: number;
}

export class FindStoresWithItemUseCase {
  constructor(private storeFinderRepository: StoreFinderRepository) {}

  async execute(request: FindStoresWithItemRequest): Promise<SearchResult> {
    console.log("🎯 Use Case: Executing Amazon-only search:", {
      itemName: request.itemName,
      location: `${request.latitude}, ${request.longitude}`,
      radius: request.radius || APP_CONSTANTS.RADIUS,
      searchType: "Amazon API",
    });

    if(!APP_CONSTANTS.SERPAPI_API_KEY) {
      throw new Error('SerpApi API key is not configured');
    }

    const { itemName, latitude, longitude, radius = APP_CONSTANTS.RADIUS } = request;

    if (!itemName?.trim()) {
      throw new Error('Item name is required');
    }

    if (latitude < -90 || latitude > 90) {
      throw new Error('Latitude must be between -90 and 90');
    }

    if (longitude < -180 || longitude > 180) {
      throw new Error('Longitude must be between -180 and 180');
    }

    console.log("✅ Use Case: Validation passed, calling Amazon repository");

    const result = await this.storeFinderRepository.findStoresWithItem(
      itemName.trim(),
      { latitude, longitude },
      Number(radius)
    );

    console.log("✅ Use Case: Amazon repository call completed:", {
      resultsCount: result.results.length,
      allResultsHaveProductUrls: result.results.every(r => r.productUrl),
      allResultsAreAmazon: result.results.every(r => r.store.name === "Amazon"),
      fromCache: result.fromCache || false,
    });

    // Validate that all results are Amazon (quality check)
    const nonAmazonResults = result.results.filter(r => r.store.name !== "Amazon");
    if (nonAmazonResults.length > 0) {
      console.warn("⚠️ Warning: Non-Amazon results found:", nonAmazonResults.length);
    }

    return result;
  }
}