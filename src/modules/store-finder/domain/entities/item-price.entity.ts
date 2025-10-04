// src/modules/store-finder/domain/entities/item-price.entity.ts
import { Store } from "./store.entity";

export interface ItemPrice {
  id: string;
  itemName: string;
  price: number;
  currency: string;
  availability: boolean;
  store: Store;
  distance?: number; // Distance in miles
  lastUpdated: Date;
  productUrl?: string | null; // Direct link to shop-specific Amazon product page (null if shop not on Amazon)
  productId?: string;  // Google's unique product identifier
  thumbnail?: string;  // Product image thumbnail
}