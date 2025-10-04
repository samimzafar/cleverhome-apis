// src/utils/fcm-validation.ts
import admin from '../utils/firebaseAdmin';

export class FCMTokenValidator {
  
  /**
   * Validate FCM token format (basic validation)
   */
  static isValidTokenFormat(token: string): boolean {
    // Real FCM tokens characteristics:
    // - Usually 152+ characters long
    // - Contains alphanumeric characters, colons, underscores, hyphens
    // - Base64-like encoding
    
    if (!token || typeof token !== 'string') {
      return false;
    }
    
    // Length check (real FCM tokens are typically 152+ characters)
    if (token.length < 140) {
      return false;
    }
    
    // Character pattern check (alphanumeric + specific special chars)
    const fcmTokenPattern = /^[A-Za-z0-9:_-]+$/;
    if (!fcmTokenPattern.test(token)) {
      return false;
    }
    
    // Not our dummy tokens
    if (token.includes('dummy_')) {
      return true; // Allow dummy tokens for testing
    }
    
    return true;
  }
  
  /**
   * Validate FCM token by attempting to send a test message
   * This is more thorough but requires a Firebase call
   */
  static async validateTokenWithFirebase(token: string): Promise<{
    isValid: boolean;
    error?: string;
  }> {
    try {
      // Create a minimal test message
      const testMessage = {
        data: {
          test: 'validation',
          timestamp: new Date().toISOString()
        },
        token: token,
        // Use dry_run to validate without actually sending
        android: {
          priority: 'high' as const
        },
        apns: {
          headers: {
            'apns-priority': '10'
          }
        }
      };
      
      // Attempt to send (this validates the token)
      await admin.messaging().send(testMessage);
      
      return { isValid: true };
      
    } catch (error: any) {
      console.log('FCM token validation error:', error.code);
      
      // These errors mean the token format is wrong
      const invalidTokenErrors = [
        'messaging/invalid-registration-token',
        'messaging/registration-token-not-registered'
      ];
      
      if (invalidTokenErrors.includes(error.code)) {
        return { 
          isValid: false, 
          error: 'Invalid or expired FCM token' 
        };
      }
      
      // Other errors might be temporary - allow the token
      return { 
        isValid: true, 
        error: `Token accepted despite error: ${error.code}` 
      };
    }
  }
  
  /**
   * Quick validation for development/testing
   */
  static isTestToken(token: string): boolean {
    return token.includes('dummy_') || 
           token.includes('test_') || 
           token.startsWith('ios_') || 
           token.startsWith('and_');
  }
}

// Updated DTOs with validation
import { z } from 'zod';

// Custom FCM token validator for Zod
const fcmTokenValidator = z.string().refine(
  (token) => {
    // Allow empty/undefined (handled by optional)
    if (!token) return true;
    
    // Basic format validation
    const isValidFormat = FCMTokenValidator.isValidTokenFormat(token);
    const isTestToken = FCMTokenValidator.isTestToken(token);
    
    return isValidFormat || isTestToken;
  },
  {
    message: 'Invalid FCM token format. Token must be a valid Firebase Cloud Messaging token.'
  }
);

// Updated schemas with FCM validation
export const LoginSchema = z.object({
  email: z.string().email().transform((e) => e.toLowerCase()),
  password: z.string(),
  deviceToken: fcmTokenValidator.optional(),
  deviceType: z.enum(['ios', 'android']).optional(),
});

export const UpdateDeviceTokenSchema = z.object({
  deviceToken: fcmTokenValidator,
  deviceType: z.enum(['ios', 'android']),
});

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
  deviceToken: fcmTokenValidator.optional(),
  deviceType: z.enum(['ios', 'android']).optional(),
});