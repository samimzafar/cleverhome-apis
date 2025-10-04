// src/modules/store-finder/interfaces/http/controllers/store-finder.controller.ts
import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { FindStoresWithItemUseCase } from "../../../application/usecases/find-stores-with-item.use-case";
import {
  FindStoresRequestDto,
  FindStoresResponseDto,
  findStoresRequestSchema,
} from "../dtos/store-finder.dto";

export class StoreFinderController {
  constructor(private findStoresWithItemUseCase: FindStoresWithItemUseCase) {}

  async findStores(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request using Zod
    const validatedData = findStoresRequestSchema.parse(req.body);

    console.log("🎯 Controller: Processing Amazon-only search request:", {
      itemName: validatedData.itemName,
      location: `${validatedData.latitude}, ${validatedData.longitude}`,
      radius: validatedData.radius || 25,
      searchType: "Amazon API",
    });

    // Execute use case
    const result = await this.findStoresWithItemUseCase.execute({
      itemName: validatedData.itemName,
      latitude: validatedData.latitude,
      longitude: validatedData.longitude,
      radius: validatedData.radius || 25,
    });

    console.log("🔍 Controller: Amazon search completed:", {
      resultsCount: result.results.length,
      allResultsHaveProductUrls: result.results.every(r => r.productUrl),
      allResultsAreAmazon: result.results.every(r => r.store.name === "Amazon Canada"),
      resultsWithCoordinates: result.results.filter(r => r.store.latitude && r.store.longitude).length,
      fromCache: result.fromCache || false,
    });

    // Format response with Amazon-specific validation
    const response: FindStoresResponseDto = {
      success: true,
      data: {
        itemName: result.itemName,
        searchLocation: {
          latitude: result.searchLocation.latitude,
          longitude: result.searchLocation.longitude,
          radius: result.searchLocation.radius,
          area: result.searchLocation.area,
        },
        results: result.results.map((item) => ({
          id: item.id,
          itemName: item.itemName,
          price: item.price,
          currency: item.currency,
          availability: item.availability,
          distance: item.distance,
          store: {
            id: item.store.id,
            name: item.store.name,
            address: item.store.address,
            phone: item.store.phone,
            website: item.store.website, // Amazon.ca
            latitude: item.store.latitude,   // ✅ Store coordinates
            longitude: item.store.longitude, // ✅ Store coordinates
            image: item.store.image,
            description: item.store.description,
          },
          productUrl: item.productUrl, // ✅ Direct Amazon product URL
          productId: item.productId,   // ✅ Amazon ASIN
          thumbnail: item.thumbnail,   // ✅ Product image
          lastUpdated: item.lastUpdated.toISOString(),
        })),
        searchedAt: result.searchedAt.toISOString(),
        fromCache: result.fromCache || false,
      },
    };

    // Enhanced response validation with coordinate information
    console.log("🎯 Controller: Final Amazon Response Summary:", {
      itemName: response.data.itemName,
      resultsCount: response.data.results.length,
      allResultsHaveProductUrls: response.data.results.every(r => r.productUrl),
      allResultsAreAmazon: response.data.results.every(r => r.store.name === "Amazon Canada"),
      resultsWithCoordinates: response.data.results.filter(r => r.store.latitude && r.store.longitude).length,
      searchedAt: response.data.searchedAt,
      fromCache: response.data.fromCache,
      sampleAmazonResult: response.data.results[0] ? {
        store: response.data.results[0].store.name,
        storeCoordinates: response.data.results[0].store.latitude && response.data.results[0].store.longitude ? 
          `${response.data.results[0].store.latitude}, ${response.data.results[0].store.longitude}` : 'NO COORDINATES',
        storeAddress: response.data.results[0].store.address,
        distance: response.data.results[0].distance ? `${response.data.results[0].distance.toFixed(2)} miles` : 'NO DISTANCE',
        productUrl: response.data.results[0].productUrl ? 
          response.data.results[0].productUrl.substring(0, 50) + "..." : 'NO URL',
        asin: response.data.results[0].productId || 'NO ASIN',
        price: response.data.results[0].price,
      } : null,
    });

    // Quality check for Amazon-only results
    const nonAmazonResults = response.data.results.filter(r => r.store.name !== "Amazon Canada");
    if (nonAmazonResults.length > 0) {
      console.warn(`⚠️ Warning: ${nonAmazonResults.length} non-Amazon results found:`, 
        nonAmazonResults.map(r => r.store.name)
      );
    }

    const missingUrls = response.data.results.filter(r => !r.productUrl).length;
    if (missingUrls > 0) {
      console.warn(`⚠️ Warning: ${missingUrls} results missing productUrl`);
    } else {
      console.log("✅ All Amazon results have direct product URLs");
    }

    const missingCoordinates = response.data.results.filter(r => !r.store.latitude || !r.store.longitude).length;
    if (missingCoordinates > 0) {
      console.warn(`⚠️ Warning: ${missingCoordinates} results missing store coordinates`);
    } else {
      console.log("✅ All Amazon results have store coordinates");
    }

    // Log distances if available
    const resultsWithDistance = response.data.results.filter(r => r.distance !== undefined);
    if (resultsWithDistance.length > 0) {
      const avgDistance = resultsWithDistance.reduce((sum, r) => sum + (r.distance || 0), 0) / resultsWithDistance.length;
      console.log(`📍 Distance metrics: ${resultsWithDistance.length}/${response.data.results.length} results have distance, average: ${avgDistance.toFixed(2)} miles`);
    }

    res.json(response);
  } catch (error) {
    console.error("❌ Controller Error:", error);
    
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.errors.map(
          (err) => `${err.path.join(".")}: ${err.message}`
        ),
      });
      return;
    }
    next(error);
  }
}
}