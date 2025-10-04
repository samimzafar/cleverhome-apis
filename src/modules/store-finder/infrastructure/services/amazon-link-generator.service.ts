// src/modules/store-finder/infrastructure/services/amazon-link-generator.service.ts

import { ApiService } from "./api.service";
import { CacheService } from "./cache.service";
import { AmazonLinkGeneratorConfig } from "../types/common.types";

export class AmazonLinkGeneratorService {
  private apiService: ApiService;
  private cacheService: CacheService;
  private config: AmazonLinkGeneratorConfig;
  private readonly AMAZON_LINK_TTL = 7 * 24 * 60 * 60; // 7 days

  constructor(
    apiKey: string, 
    cacheService: CacheService,
    config: Partial<AmazonLinkGeneratorConfig> = {}
  ) {
    this.apiService = new ApiService();
    this.cacheService = cacheService;
    this.config = {
      preferredDomain: config.preferredDomain || "amazon.ca",
      searchFallback: config.searchFallback ?? true,
      ...config
    };
  }

  /**
   * Generate Amazon product link for any item (independent of store)
   */
  async generateAmazonLink(itemName: string, itemDescription?: string): Promise<string | undefined> {
    const cacheKey = this.cacheService.generateKey("amazon_link", this.normalizeItemName(itemName));
    
    // Check cache first
    const cachedLink = this.cacheService.get<string>(cacheKey);
    if (cachedLink) {
      console.log("🔗 Using cached Amazon link for:", itemName);
      return cachedLink;
    }

    console.log("🔍 Generating Amazon link for:", itemName);

    try {
      // Search Amazon for the product
      const amazonProduct = await this.searchAmazonForProduct(itemName, itemDescription);
      
      if (amazonProduct) {
        const productLink = this.createCleanAmazonUrl(amazonProduct.asin, amazonProduct.title);
        
        // Cache the link
        this.cacheService.set(cacheKey, productLink, this.AMAZON_LINK_TTL);
        
        console.log("✅ Generated Amazon link:", productLink);
        return productLink;
      }

      // Fallback to search URL if no specific product found
      if (this.config.searchFallback) {
        const searchLink = this.createAmazonSearchUrl(itemName);
        console.log("🔍 Using Amazon search fallback:", searchLink);
        return searchLink;
      }

    } catch (error: any) {
      console.warn("Failed to generate Amazon link:", error.message);
    }

    return undefined;
  }

  /**
   * Search Amazon API for specific product
   */
  private async searchAmazonForProduct(
    itemName: string, 
    itemDescription?: string
  ): Promise<{ asin: string; title: string } | undefined> {
    
    const searchQuery = this.buildSearchQuery(itemName, itemDescription);
    
    const amazonParams = {
      engine: "amazon",
      k: searchQuery,
      amazon_domain: this.config.preferredDomain,
      api_key: process.env.SERPAPI_API_KEY,
      sort_by: "relevanceblender",
      page: 1,
      include_html: "false"
    };

    console.log("📡 Searching Amazon for product:", this.apiService.hideApiKey(amazonParams));

    const response = await this.apiService.get("https://serpapi.com/search", amazonParams);

    if (response.data?.organic_results?.length > 0) {
      const firstResult = response.data.organic_results[0];
      
      if (firstResult.asin && firstResult.title) {
        console.log("🎯 Found Amazon product:", {
          asin: firstResult.asin,
          title: firstResult.title.substring(0, 50) + "...",
          price: firstResult.price
        });
        
        return {
          asin: firstResult.asin,
          title: firstResult.title
        };
      }
    }

    console.log("❌ No Amazon product found for:", searchQuery);
    return undefined;
  }

  /**
   * Build optimal search query for Amazon
   */
  private buildSearchQuery(itemName: string, itemDescription?: string): string {
    let query = itemName.trim();
    
    // Add description keywords if available
    if (itemDescription) {
      const descriptionKeywords = this.extractKeywords(itemDescription);
      if (descriptionKeywords.length > 0) {
        query += " " + descriptionKeywords.slice(0, 3).join(" ");
      }
    }

    // Clean and limit query length
    return query
      .replace(/[^\w\s-]/g, " ")  // Remove special chars
      .replace(/\s+/g, " ")       // Normalize spaces
      .trim()
      .substring(0, 100);         // Limit length
  }

  /**
   * Extract relevant keywords from description
   */
  private extractKeywords(description: string): string[] {
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 
      'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'being'
    ]);

    return description
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.has(word))
      .slice(0, 5); // Top 5 keywords
  }

  /**
   * Create clean Amazon product URL
   */
  private createCleanAmazonUrl(asin: string, title?: string): string {
    if (!this.isValidAsin(asin)) {
      throw new Error(`Invalid ASIN format: ${asin}`);
    }

    // Create clean Amazon URL with ASIN
    let url = `https://www.${this.config.preferredDomain}/dp/${asin}`;
    
    // Optionally add SEO-friendly title in URL
    if (title) {
      const seoTitle = this.createSeoTitle(title);
      url = `https://www.${this.config.preferredDomain}/${seoTitle}/dp/${asin}`;
    }

    return url;
  }

  /**
   * Create Amazon search URL as fallback
   */
  private createAmazonSearchUrl(itemName: string): string {
    const searchQuery = this.normalizeItemName(itemName);
    return `https://www.${this.config.preferredDomain}/s?k=${encodeURIComponent(searchQuery)}`;
  }

  /**
   * Create SEO-friendly title for URL
   */
  private createSeoTitle(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")  // Remove special chars
      .replace(/\s+/g, "-")      // Replace spaces with hyphens
      .replace(/-+/g, "-")       // Remove multiple hyphens
      .substring(0, 50)          // Limit length
      .replace(/^-+|-+$/g, "");  // Remove leading/trailing hyphens
  }

  /**
   * Validate ASIN format
   */
  private isValidAsin(asin: string): boolean {
    return /^[A-Z0-9]{10}$/.test(asin);
  }

  /**
   * Normalize item name for consistent caching and searching
   */
  private normalizeItemName(itemName: string): string {
    return itemName
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Check if a specific shop/store sells the item on Amazon
   */
  async generateShopSpecificAmazonLink(
    shopName: string, 
    itemName: string, 
    itemDescription?: string
  ): Promise<string | null> {
    const cacheKey = this.cacheService.generateKey(
      "shop_amazon_link", 
      this.normalizeItemName(shopName), 
      this.normalizeItemName(itemName)
    );
    
    // Check cache first
    const cachedLink = this.cacheService.get<string | null>(cacheKey);
    if (cachedLink !== undefined) {
      console.log(`🔗 Using cached shop-specific Amazon link for ${shopName}:`, itemName);
      return cachedLink;
    }

    console.log(`🔍 Checking if ${shopName} sells ${itemName} on Amazon...`);

    try {
      // Search for the specific shop + item combination on Amazon
      const amazonProduct = await this.searchAmazonForShopProduct(shopName, itemName, itemDescription);
      
      if (amazonProduct) {
        const productLink = this.createCleanAmazonUrl(amazonProduct.asin, amazonProduct.title);
        
        // Cache the link
        this.cacheService.set(cacheKey, productLink, this.AMAZON_LINK_TTL);
        
        console.log(`✅ Found ${shopName} selling ${itemName} on Amazon:`, productLink);
        return productLink;
      }

      // Cache null result to avoid repeated searches
      this.cacheService.set(cacheKey, null, this.AMAZON_LINK_TTL);
      console.log(`❌ ${shopName} does not sell ${itemName} on Amazon`);
      return null;

    } catch (error: any) {
      console.warn(`Failed to check ${shopName} on Amazon:`, error.message);
      // Cache null result for errors too
      this.cacheService.set(cacheKey, null, this.AMAZON_LINK_TTL);
      return null;
    }
  }

  /**
   * Search Amazon for a specific shop + product combination
   */
  private async searchAmazonForShopProduct(
    shopName: string,
    itemName: string, 
    itemDescription?: string
  ): Promise<{ asin: string; title: string } | undefined> {
    
    // Build search query that includes shop name
    const searchQuery = this.buildShopSpecificSearchQuery(shopName, itemName, itemDescription);
    
    const amazonParams = {
      engine: "amazon",
      k: searchQuery,
      amazon_domain: this.config.preferredDomain,
      api_key: process.env.SERPAPI_API_KEY,
      sort_by: "relevanceblender",
      page: 1,
      include_html: "false"
    };

    console.log("📡 Searching Amazon for shop-specific product:", this.apiService.hideApiKey(amazonParams));

    const response = await this.apiService.get("https://serpapi.com/search", amazonParams);

    if (response.data?.organic_results?.length > 0) {
      // Look for results that mention the shop name or are sold by the shop
      for (const result of response.data.organic_results) {
        if (result.asin && result.title) {
          // Check if the product is sold by the specific shop
          const title = result.title.toLowerCase();
          const shopNameLower = shopName.toLowerCase();
          const description = (result.snippet || '').toLowerCase();
          const seller = (result.seller || '').toLowerCase();
          const fulfilledBy = (result.fulfilled_by || '').toLowerCase();
          
          // Enhanced shop name matching for Canadian stores
          const shopVariations = this.getShopNameVariations(shopName);
          const isShopMatch = shopVariations.some(variation => {
            const varLower = variation.toLowerCase();
            return title.includes(varLower) || 
                   description.includes(varLower) ||
                   seller.includes(varLower) ||
                   fulfilledBy.includes(varLower);
          });
          
          if (isShopMatch) {
            console.log(`🎯 Found ${shopName} product on Amazon:`, {
              asin: result.asin,
              title: result.title.substring(0, 50) + "...",
              seller: result.seller || 'N/A',
              fulfilledBy: result.fulfilled_by || 'N/A',
              matchedVariations: shopVariations.filter(v => 
                title.includes(v.toLowerCase()) || 
                description.includes(v.toLowerCase()) ||
                seller.includes(v.toLowerCase()) ||
                fulfilledBy.includes(v.toLowerCase())
              ),
              price: result.price
            });
            
            return {
              asin: result.asin,
              title: result.title
            };
          }
        }
      }
    }

    console.log(`❌ No ${shopName}-specific product found on Amazon for:`, searchQuery);
    return undefined;
  }

  /**
   * Get variations of shop names for better matching
   */
  private getShopNameVariations(shopName: string): string[] {
    const variations = [shopName];
    const shopLower = shopName.toLowerCase();
    
    // Canadian store variations
    const storeVariations: { [key: string]: string[] } = {
      'canadian tire': ['canadian tire', 'canadiantire', 'cdn tire', 'canadian tire corporation'],
      'home hardware': ['home hardware', 'homehardware', 'home hardware stores'],
      'rona': ['rona', 'rona inc', 'rona canada'],
      'costco': ['costco', 'costco wholesale', 'costco canada'],
      'walmart': ['walmart', 'walmart canada', 'walmart.ca'],
      'best buy': ['best buy', 'bestbuy', 'best buy canada'],
      'lowe\'s': ['lowes', 'lowe\'s', 'lowe\'s canada'],
      'princess auto': ['princess auto', 'princessauto'],
      'staples': ['staples', 'staples canada', 'staples business'],
    };
    
    // Find matching variations
    for (const [key, vars] of Object.entries(storeVariations)) {
      if (shopLower.includes(key) || key.includes(shopLower)) {
        variations.push(...vars);
        break;
      }
    }
    
    // Remove duplicates and return
    return [...new Set(variations)];
  }

  /**
   * Build search query that targets specific shop + product
   */
  private buildShopSpecificSearchQuery(shopName: string, itemName: string, itemDescription?: string): string {
    let query = `${itemName} ${shopName}`;
    
    // Add description keywords if available
    if (itemDescription) {
      const descriptionKeywords = this.extractKeywords(itemDescription);
      if (descriptionKeywords.length > 0) {
        query += " " + descriptionKeywords.slice(0, 2).join(" ");
      }
    }

    // Clean and limit query length
    return query
      .replace(/[^\w\s-]/g, " ")  // Remove special chars
      .replace(/\s+/g, " ")       // Normalize spaces
      .trim()
      .substring(0, 100);         // Limit length
  }

  /**
   * Generate Amazon links in bulk for multiple items
   */
  async generateAmazonLinksInBulk(
    items: Array<{ name: string; description?: string }>
  ): Promise<Map<string, string | undefined>> {
    const linkMap = new Map<string, string | undefined>();
    
    console.log(`🔗 Generating Amazon links for ${items.length} items...`);
    
    // Process items in parallel (but limit concurrency)
    const concurrencyLimit = 3;
    const chunks = this.chunkArray(items, concurrencyLimit);
    
    for (const chunk of chunks) {
      const promises = chunk.map(async (item) => {
        const link = await this.generateAmazonLink(item.name, item.description);
        return { name: item.name, link };
      });
      
      const results = await Promise.all(promises);
      results.forEach(({ name, link }) => {
        linkMap.set(name, link);
      });
    }
    
    console.log(`✅ Generated ${linkMap.size} Amazon links`);
    return linkMap;
  }

  /**
   * Generate shop-specific Amazon links for multiple shops
   */
  async generateShopSpecificAmazonLinksInBulk(
    shops: Array<{ shopName: string; itemName: string; description?: string }>
  ): Promise<Map<string, string | null>> {
    const linkMap = new Map<string, string | null>();
    
    console.log(`🔗 Generating shop-specific Amazon links for ${shops.length} shops...`);
    
    // Process shops in parallel (but limit concurrency)
    const concurrencyLimit = 2; // Lower concurrency for more complex queries
    const chunks = this.chunkArray(shops, concurrencyLimit);
    
    for (const chunk of chunks) {
      const promises = chunk.map(async (shop) => {
        const link = await this.generateShopSpecificAmazonLink(
          shop.shopName, 
          shop.itemName, 
          shop.description
        );
        return { key: `${shop.shopName}_${shop.itemName}`, link };
      });
      
      const results = await Promise.all(promises);
      results.forEach(({ key, link }) => {
        linkMap.set(key, link);
      });
    }
    
    console.log(`✅ Generated ${linkMap.size} shop-specific Amazon links`);
    return linkMap;
  }

  /**
   * Utility to chunk array for batch processing
   */
  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }
}