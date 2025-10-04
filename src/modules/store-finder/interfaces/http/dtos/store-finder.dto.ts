// src/modules/store-finder/interfaces/dtos/store-finder.dto.ts
import { z } from "zod";

export const findStoresRequestSchema = z.object({
  itemName: z
    .string()
    .min(1, "Item name is required")
    .max(100, "Item name must be less than 100 characters")
    .trim(),
  latitude: z
    .number()
    .min(-90, "Latitude must be between -90 and 90")
    .max(90, "Latitude must be between -90 and 90"),
  longitude: z
    .number()
    .min(-180, "Longitude must be between -180 and 180")
    .max(180, "Longitude must be between -180 and 180"),
  radius: z
    .number()
    .min(1, "Radius must be at least 1 mile")
    .max(100, "Radius must be at most 100 miles")
    .default(25)
    .optional(),
});

export type FindStoresRequestDto = z.infer<typeof findStoresRequestSchema>;

export interface FindStoresResponseDto {
  success: boolean;
  data: {
    itemName: string;
    searchLocation: {
      latitude: number;
      longitude: number;
      radius: number;
      area: string; // For caching - specific area identifier
    };
    results: Array<{
      id: string;
      itemName: string;
      price: number;
      currency: string;
      availability: boolean;
      distance?: number; // Distance from search location in miles
      store: {
        id: string;
        name: string;
        address: string;
        phone?: string;
        website?: string; // Store's main website (amazon.com, ebay.com, etc.)
        latitude?: number;
        longitude?: number;
        image?: string;   // Store image or logo
        description?: string; // Store description
      };
      productUrl?: string | null; // Direct link to shop-specific Amazon product page (null if shop not on Amazon)
      productId?: string;  // Google's unique product identifier
      thumbnail?: string;  // Product image thumbnail URL
      lastUpdated: string; // ISO date string
    }>;
    searchedAt: string; // ISO date string
    fromCache: boolean; // Whether result was served from cache
  };
}