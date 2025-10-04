// src/config/Jwt/jwt.ts - Enhanced with debugging
import jwt, { SignOptions, JwtPayload } from 'jsonwebtoken';
import { APP_CONSTANTS } from '../../constants/AppConstant/app.constants';

// Extended JWT payload interface
interface ExtendedJwtPayload extends JwtPayload {
  userId?: string;
  email?: string;
  tokenType?: string;
  isPasswordSet?: boolean;
  id?: string;
}

const JWT_SECRET = APP_CONSTANTS.JWTSECRETKEY || 'your-super-secret';
const REFRESH_TOKEN_SECRET = APP_CONSTANTS.REFRESH_TOKEN_SECRET || 'refresh-super-secret';

// Add debugging function with proper TypeScript types
export function debugToken(token: string) {
  try {
    const decoded = jwt.decode(token, { complete: true }) as {
      header: any;
      payload: jwt.JwtPayload & { exp?: number; iat?: number; tokenType?: string };
    } | null;
    
    if (!decoded) {
      console.error('❌ Could not decode token');
      return null;
    }

    const payload = decoded.payload;
    console.log('🔍 Token Debug Info:', {
      header: decoded.header,
      payload: payload,
      currentTime: new Date().toISOString(),
      currentTimestamp: Math.floor(Date.now() / 1000),
      tokenExp: payload.exp,
      tokenExpDate: payload.exp ? new Date(payload.exp * 1000).toISOString() : 'No exp',
      timeUntilExpiry: payload.exp ? payload.exp - Math.floor(Date.now() / 1000) : 'N/A',
      isExpired: payload.exp ? payload.exp < Math.floor(Date.now() / 1000) : 'Unknown'
    });
    return decoded;
  } catch (error) {
    console.error('❌ Token decode error:', error);
    return null;
  }
}

// Generate setup token (for OTP verification and password setting)
export function signSetupToken(payload: object, expiresIn: SignOptions['expiresIn'] = '15m') {
  const token = jwt.sign({ ...payload, tokenType: 'setup' }, JWT_SECRET, { expiresIn });
  console.log('🔧 Setup token created:', { expiresIn, currentTime: new Date().toISOString() });
  // debugToken(token); // Uncomment for debugging
  return token;
}

// Generate access token (for API access after password is set)
export function signAccessToken(payload: object, expiresIn: SignOptions['expiresIn'] = '1h') { // Changed from 15m to 1h
  const token = jwt.sign({ ...payload, tokenType: 'access' }, JWT_SECRET, { expiresIn });
  console.log('🔑 Access token created:', { expiresIn, currentTime: new Date().toISOString() });
  // debugToken(token); // Uncomment for debugging
  return token;
}

// Generate refresh token (longer-lived for getting new access tokens)
export function signRefreshToken(payload: object, expiresIn: SignOptions['expiresIn'] = '7d') {
  const token = jwt.sign({ ...payload, tokenType: 'refresh' }, REFRESH_TOKEN_SECRET, { expiresIn });
  console.log('🔄 Refresh token created:', { expiresIn, currentTime: new Date().toISOString() });
  return token;
}

// Verify access/setup JWT token with enhanced error handling
export function verifyJwt<T>(token: string): T {
  try {
    console.log('🔐 Verifying token at:', new Date().toISOString());
    // debugToken(token); // Uncomment for debugging
    
    const decoded = jwt.verify(token, JWT_SECRET) as T;
    console.log('✅ Token verification successful');
    return decoded;
  } catch (error: any) {
    console.error('❌ JWT verification failed:', {
      error: error.message,
      tokenPreview: token.substring(0, 50) + '...',
      currentTime: new Date().toISOString()
    });
    
    // Add specific error handling
    if (error.name === 'TokenExpiredError') {
      console.error('🕐 Token expired at:', error.expiredAt);
    } else if (error.name === 'JsonWebTokenError') {
      console.error('🔒 Invalid token structure or signature');
    } else if (error.name === 'NotBeforeError') {
      console.error('⏰ Token not active yet');
    }
    
    throw error;
  }
}

// Verify refresh token
export function verifyRefreshToken<T>(token: string): T {
  try {
    return jwt.verify(token, REFRESH_TOKEN_SECRET) as T;
  } catch (error: any) {
    console.error('❌ Refresh token verification failed:', error.message);
    throw error;
  }
}

// Helper function to get expiry date from token with proper types
export function getTokenExpiry(token: string): Date {
  try {
    const decoded = jwt.decode(token) as jwt.JwtPayload | null;
    if (!decoded || typeof decoded === 'string' || !decoded.exp) {
      console.warn('⚠️ Could not decode token expiry, using default');
      return new Date(Date.now() + 24 * 60 * 60 * 1000);
    }
    
    const expiryDate = new Date(decoded.exp * 1000);
    console.log('📅 Token expires at:', expiryDate.toISOString());
    return expiryDate;
  } catch (error) {
    console.warn('⚠️ Error decoding token expiry, using default:', error);
    return new Date(Date.now() + 24 * 60 * 60 * 1000);
  }
}

// Add a function to check if token is about to expire with proper types
export function isTokenNearExpiry(token: string, minutesThreshold: number = 5): boolean {
  try {
    const decoded = jwt.decode(token) as jwt.JwtPayload | null;
    if (!decoded || typeof decoded === 'string' || !decoded.exp) {
      return true;
    }
    
    const now = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = decoded.exp - now;
    const thresholdInSeconds = minutesThreshold * 60;
    
    return timeUntilExpiry <= thresholdInSeconds;
  } catch {
    return true;
  }
}

// Utility to create token with custom expiry for testing
export function createTestToken(payload: object, expiresInSeconds: number): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const tokenPayload: ExtendedJwtPayload = { 
    ...payload, 
    exp, 
    tokenType: 'access',
    iat: Math.floor(Date.now() / 1000)
  };
  return jwt.sign(tokenPayload, JWT_SECRET);
}