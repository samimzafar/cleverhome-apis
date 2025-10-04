// src/services/token-blacklist.service.ts - FIXED TypeScript errors
import { prisma } from '../config/Prisma/prisma';

interface TokenCacheEntry {
  isBlacklisted: boolean;
  expiresAt: number;
}

interface ServiceStats {
  memoryTokens: number;
  responseCache: number;
  isInitialized: boolean;
  memoryUsage: string;
}

interface HealthCheckResult {
  healthy: boolean;
  responseTime: number;
  stats: ServiceStats;
}

export class TokenBlacklistService {
  // In-memory storage for fast lookups
  private blacklistedTokens = new Set<string>();
  private tokenExpiries = new Map<string, Date>();
  
  // Response cache to avoid repeated database checks
  private responseCache = new Map<string, boolean>();
  private cacheExpiry = new Map<string, number>();
  private readonly CACHE_DURATION = 60000; // 1 minute cache for non-blacklisted tokens
  
  // Service state
  private isInitialized = false;
  private cleanupTimer: NodeJS.Timeout | null = null;
  private readonly CLEANUP_INTERVAL = 300000; // 5 minutes
  private readonly MAX_MEMORY_TOKENS = 10000; // Prevent memory leaks
  
  constructor() {
    // Bind methods to ensure proper 'this' context
    this.performMaintenance = this.performMaintenance.bind(this);
    this.initializeService();
  }

  /**
   * Initialize service by loading existing blacklisted tokens and starting cleanup
   */
  private async initializeService(): Promise<void> {
    const startTime = Date.now();
    console.log('🚀 Initializing TokenBlacklistService...');
    
    try {
      // Load existing blacklisted tokens into memory
      await this.loadBlacklistedTokens();
      
      // Start automated cleanup
      this.startCleanupTimer();
      
      this.isInitialized = true;
      console.log(`✅ TokenBlacklistService initialized in ${Date.now() - startTime}ms`);
      
    } catch (error) {
      console.error('❌ Failed to initialize TokenBlacklistService:', error);
      // Continue with empty set - service will still work but without existing tokens
      this.isInitialized = true;
    }
  }

  /**
   * Load existing blacklisted tokens from database into memory
   */
  private async loadBlacklistedTokens(): Promise<void> {
    try {
      const tokens = await prisma.tokenBlacklist.findMany({
        where: {
          expiresAt: {
            gt: new Date() // Only load non-expired tokens
          }
        },
        select: {
          token: true,
          expiresAt: true
        },
        // Limit to prevent memory issues with very large blacklists
        take: this.MAX_MEMORY_TOKENS,
        orderBy: {
          expiresAt: 'desc' // Load newest first
        }
      });

      // Populate in-memory structures
      for (const tokenData of tokens) {
        this.blacklistedTokens.add(tokenData.token);
        this.tokenExpiries.set(tokenData.token, tokenData.expiresAt);
      }

      console.log(`📋 Loaded ${tokens.length} blacklisted tokens into memory`);
      
    } catch (error) {
      console.error('❌ Error loading blacklisted tokens:', error);
      throw error;
    }
  }

  /**
   * SUPER FAST: Check if token is blacklisted using in-memory cache
   */
  public async isTokenBlacklisted(token: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      // Wait for initialization if needed (should be very quick after first call)
      if (!this.isInitialized) {
        await this.waitForInitialization();
      }

      // STEP 1: Check response cache first (fastest - O(1))
      const cached = this.getFromResponseCache(token);
      if (cached !== null) {
        const checkTime = Date.now() - startTime;
        if (checkTime > 1) console.log(`⚡ Cache hit in ${checkTime}ms`);
        return cached;
      }

      // STEP 2: Check in-memory blacklist (very fast - O(1))
      if (this.blacklistedTokens.has(token)) {
        // Double-check expiry
        const expiry = this.tokenExpiries.get(token);
        if (expiry && expiry > new Date()) {
          this.setResponseCache(token, true);
          const checkTime = Date.now() - startTime;
          if (checkTime > 1) console.log(`⚡ Memory hit in ${checkTime}ms`);
          return true;
        } else {
          // Token expired, remove from memory
          this.removeFromMemory(token);
        }
      }

      // STEP 3: Token not in memory - check database (rare case)
      const dbResult = await this.checkDatabaseAndCache(token);
      
      const totalTime = Date.now() - startTime;
      console.log(`🔍 Token check completed in ${totalTime}ms (db: ${dbResult})`);
      
      // Log slow operations
      if (totalTime > 10) {
        console.warn(`⚠️ Slow token blacklist check: ${totalTime}ms`);
      }
      
      return dbResult;
      
    } catch (error) {
      const errorTime = Date.now() - startTime;
      console.error(`❌ Error checking token blacklist after ${errorTime}ms:`, error);
      
      // IMPORTANT: Return false on error to avoid blocking legitimate users
      this.setResponseCache(token, false);
      return false;
    }
  }

  /**
   * Add token to blacklist with immediate in-memory update
   */
  public async blacklistToken(token: string, expiresAt: Date): Promise<void> {
    const startTime = Date.now();
    
    try {
      // STEP 1: Add to memory immediately for instant effect
      this.blacklistedTokens.add(token);
      this.tokenExpiries.set(token, expiresAt);
      this.setResponseCache(token, true);
      
      // STEP 2: Persist to database (don't block if this fails)
      this.persistTokenToDatabase(token, expiresAt).catch((error: unknown) => {
        console.error('❌ Failed to persist blacklisted token:', error);
        // Remove from memory if database persistence fails
        this.removeFromMemory(token);
      });
      
      console.log(`✅ Token blacklisted in ${Date.now() - startTime}ms`);
      
    } catch (error) {
      console.error('❌ Error blacklisting token:', error);
      throw new Error('Failed to blacklist token');
    }
  }

  /**
   * Database operations
   */
  private async checkDatabaseAndCache(token: string): Promise<boolean> {
    try {
      const result = await prisma.tokenBlacklist.findUnique({
        where: { token },
        select: {
          token: true,
          expiresAt: true
        }
      });

      if (result && result.expiresAt > new Date()) {
        // Add to memory for future fast access
        this.blacklistedTokens.add(token);
        this.tokenExpiries.set(token, result.expiresAt);
        this.setResponseCache(token, true);
        return true;
      } else {
        // Token not blacklisted or expired
        this.setResponseCache(token, false);
        return false;
      }
    } catch (error) {
      console.error('❌ Database check error:', error);
      return false;
    }
  }

  private async persistTokenToDatabase(token: string, expiresAt: Date): Promise<void> {
    try {
      await prisma.tokenBlacklist.create({
        data: { token, expiresAt }
      });
    } catch (error: any) {
      // Handle duplicate key errors gracefully
      if (error.code === 'P2002') {
        console.log('💾 Token already exists in database');
        return;
      }
      throw error;
    }
  }

  /**
   * Response caching for frequently checked tokens
   */
  private getFromResponseCache(token: string): boolean | null {
    const cached = this.responseCache.get(token);
    const expiry = this.cacheExpiry.get(token);
    
    if (cached !== undefined && expiry && Date.now() < expiry) {
      return cached;
    }
    
    // Clean up expired cache entry
    if (cached !== undefined) {
      this.responseCache.delete(token);
      this.cacheExpiry.delete(token);
    }
    
    return null;
  }

  private setResponseCache(token: string, isBlacklisted: boolean): void {
    // Only cache negative results (non-blacklisted tokens) temporarily
    // Positive results (blacklisted tokens) are already in memory permanently
    if (!isBlacklisted) {
      this.responseCache.set(token, isBlacklisted);
      this.cacheExpiry.set(token, Date.now() + this.CACHE_DURATION);
    }
  }

  /**
   * Memory management
   */
  private removeFromMemory(token: string): void {
    this.blacklistedTokens.delete(token);
    this.tokenExpiries.delete(token);
    this.responseCache.delete(token);
    this.cacheExpiry.delete(token);
  }

  private async waitForInitialization(): Promise<void> {
    const maxWait = 3000; // 3 seconds
    const startTime = Date.now();
    
    while (!this.isInitialized && (Date.now() - startTime) < maxWait) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    
    if (!this.isInitialized) {
      console.warn('⚠️ TokenBlacklistService initialization timeout');
      this.isInitialized = true; // Continue anyway
    }
  }

  /**
   * Automated cleanup and maintenance
   */
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.performMaintenance().catch((error: unknown) => {
        console.error('❌ Maintenance error:', error);
      });
    }, this.CLEANUP_INTERVAL);
  }

  private async performMaintenance(): Promise<void> {
    const startTime = Date.now();
    
    try {
      // Clean expired tokens from memory
      const memoryCleanup = this.cleanExpiredFromMemory();
      
      // Clean response cache
      const cacheCleanup = this.cleanExpiredFromCache();
      
      // Clean database (background operation)
      this.cleanupExpiredTokens().catch((error: unknown) => {
        console.error('❌ Background database cleanup error:', error);
      });
      
      const maintenanceTime = Date.now() - startTime;
      
      if (memoryCleanup > 0 || cacheCleanup > 0) {
        console.log(`🧹 Maintenance completed in ${maintenanceTime}ms: memory=${memoryCleanup}, cache=${cacheCleanup}`);
      }
      
    } catch (error) {
      console.error('❌ Maintenance error:', error);
    }
  }

  private cleanExpiredFromMemory(): number {
    const now = new Date();
    let cleaned = 0;
    
    for (const [token, expiry] of this.tokenExpiries.entries()) {
      if (expiry <= now) {
        this.removeFromMemory(token);
        cleaned++;
      }
    }
    
    return cleaned;
  }

  private cleanExpiredFromCache(): number {
    const now = Date.now();
    let cleaned = 0;
    
    for (const [token, expiry] of this.cacheExpiry.entries()) {
      if (now > expiry) {
        this.responseCache.delete(token);
        this.cacheExpiry.delete(token);
        cleaned++;
      }
    }
    
    return cleaned;
  }

  /**
   * Database cleanup (original method, now optimized)
   */
  public async cleanupExpiredTokens(): Promise<number> {
    try {
      const result = await prisma.tokenBlacklist.deleteMany({
        where: {
          expiresAt: {
            lt: new Date()
          }
        }
      });
      
      if (result.count > 0) {
        console.log(`🧹 Database cleanup: removed ${result.count} expired tokens`);
      }
      
      return result.count;
    } catch (error) {
      console.error('❌ Database cleanup error:', error);
      return 0;
    }
  }

  /**
   * Service monitoring and statistics
   */
  public getStats(): ServiceStats {
    const memoryUsage = (
      (this.blacklistedTokens.size * 100) + // Rough estimate per token
      (this.responseCache.size * 50) +
      (this.tokenExpiries.size * 150)
    );
    
    return {
      memoryTokens: this.blacklistedTokens.size,
      responseCache: this.responseCache.size,
      isInitialized: this.isInitialized,
      memoryUsage: `~${Math.round(memoryUsage / 1024)}KB`
    };
  }

  public async healthCheck(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    
    try {
      // Quick database connectivity test
      await prisma.tokenBlacklist.findFirst({
        select: { token: true },
        take: 1
      });
      
      const responseTime = Date.now() - startTime;
      
      return {
        healthy: true,
        responseTime,
        stats: this.getStats()
      };
    } catch (error) {
      return {
        healthy: false,
        responseTime: Date.now() - startTime,
        stats: this.getStats()
      };
    }
  }

  /**
   * Force reload from database (useful for multi-instance deployments)
   */
  public async forceReload(): Promise<void> {
    console.log('🔄 Force reloading blacklisted tokens...');
    
    try {
      // Clear current memory
      this.blacklistedTokens.clear();
      this.tokenExpiries.clear();
      this.responseCache.clear();
      this.cacheExpiry.clear();
      
      // Reload from database
      await this.loadBlacklistedTokens();
      
      console.log('✅ Force reload completed');
    } catch (error) {
      console.error('❌ Force reload failed:', error);
      throw error;
    }
  }

  /**
   * Cleanup when service is destroyed
   */
  public destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    
    this.blacklistedTokens.clear();
    this.tokenExpiries.clear();
    this.responseCache.clear();
    this.cacheExpiry.clear();
    
    console.log('🧹 TokenBlacklistService destroyed');
  }
}