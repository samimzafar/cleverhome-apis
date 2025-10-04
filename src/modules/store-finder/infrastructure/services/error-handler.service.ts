// src/modules/store-finder/infrastructure/services/error-handler.service.ts

export class ErrorHandlerService {
  static handleApiError(error: any, apiName: string): never {
    console.error(`❌ ${apiName} Error:`, {
      message: error?.message,
      status: error?.response?.status,
      data: error?.response?.data,
    });

    if (error?.response?.status === 400) {
      const errorData = error?.response?.data;
      if (errorData?.error?.includes("Invalid API key")) {
        throw new Error("Invalid SerpAPI key - check your API key");
      } else {
        throw new Error(`${apiName} bad request: ${errorData?.error || error.message}`);
      }
    } else if (error?.response?.status === 401) {
      throw new Error("Invalid SerpAPI key - check your API key");
    } else if (error?.response?.status === 429) {
      throw new Error("SerpAPI quota exceeded - check your plan limits");
    } else if (error?.code === "ENOTFOUND" || error?.code === "ECONNREFUSED") {
      throw new Error("Network connectivity issue - check internet connection");
    } else if (error?.code === "ECONNABORTED") {
      throw new Error(`Request timeout - ${apiName} took too long to respond`);
    } else {
      throw new Error(`${apiName} error: ${error?.message || "Unknown error"}`);
    }
  }
}

// src/modules/store-finder/infrastructure/services/logger.service.ts

export class LoggerService {
  private static logLevel: 'debug' | 'info' | 'warn' | 'error' = 'info';

  static setLogLevel(level: 'debug' | 'info' | 'warn' | 'error'): void {
    this.logLevel = level;
  }

  static debug(message: string, data?: any): void {
    if (this.shouldLog('debug')) {
      console.log(`🔍 [DEBUG] ${message}`, data ? data : '');
    }
  }

  static info(message: string, data?: any): void {
    if (this.shouldLog('info')) {
      console.log(`ℹ️ [INFO] ${message}`, data ? data : '');
    }
  }

  static warn(message: string, data?: any): void {
    if (this.shouldLog('warn')) {
      console.warn(`⚠️ [WARN] ${message}`, data ? data : '');
    }
  }

  static error(message: string, data?: any): void {
    if (this.shouldLog('error')) {
      console.error(`❌ [ERROR] ${message}`, data ? data : '');
    }
  }

  static success(message: string, data?: any): void {
    if (this.shouldLog('info')) {
      console.log(`✅ [SUCCESS] ${message}`, data ? data : '');
    }
  }

  static search(message: string, data?: any): void {
    if (this.shouldLog('info')) {
      console.log(`🔍 [SEARCH] ${message}`, data ? data : '');
    }
  }

  static api(message: string, data?: any): void {
    if (this.shouldLog('debug')) {
      console.log(`📡 [API] ${message}`, data ? data : '');
    }
  }

  static cache(message: string, data?: any): void {
    if (this.shouldLog('debug')) {
      console.log(`💾 [CACHE] ${message}`, data ? data : '');
    }
  }

  private static shouldLog(level: string): boolean {
    const levels = ['debug', 'info', 'warn', 'error'];
    return levels.indexOf(level) >= levels.indexOf(this.logLevel);
  }
}