// src/modules/store-finder/domain/entities/store.entity.ts
export interface Store {
  id: string;
  name: string;
  address: string;
  phone?: string;
  website?: string;      // Store's main website (amazon.com, ebay.com, etc.)
  latitude?: number;
  longitude?: number;
  image?: string;        // Store image or logo URL
  description?: string;  // Store description or product title
}