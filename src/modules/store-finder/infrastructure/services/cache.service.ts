// src/modules/store-finder/infrastructure/services/cache.service.ts

import NodeCache from "node-cache";

export class CacheService {
  private cache: NodeCache;
  private readonly DEFAULT_TTL = 30 * 24 * 60 * 60; // 30 days

  constructor(ttl?: number) {
    const safeTtl = ttl ?? this.DEFAULT_TTL;
    this.cache = new NodeCache({
      stdTTL: safeTtl,
      checkperiod: 60 * 60,
    });
  }

  get<T>(key: string): T | null {
    return this.cache.get<T>(key) || null;
  }

  set<T>(key: string, value: T, ttl?: number): void {
    if (ttl !== undefined) {
      this.cache.set(key, value, ttl);
    } else {
      this.cache.set(key, value);
    }
  }

  generateKey(prefix: string, ...parts: (string | number | undefined)[]): string {
    const validParts = parts
      .filter((part): part is string | number => part !== undefined)
      .map(part => String(part));
    return `${prefix}:${validParts.join(':')}`;
  }

  getStats() {
    return this.cache.getStats();
  }

  flush(): void {
    this.cache.flushAll();
  }
}