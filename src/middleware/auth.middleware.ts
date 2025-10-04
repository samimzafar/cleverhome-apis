// src/middleware/auth.middleware.ts - Fixed field mapping issue
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { verifyJwt, debugToken } from "../config/Jwt/jwt";
import { TokenBlacklistService } from "../services/token-blacklist.service";
import { User } from "../modules/user/domain/entities/user.entity";
import { prisma } from "../config/Prisma/prisma";

// Initialize token blacklist service
const tokenBlacklistService = new TokenBlacklistService();

// Type for JWT payload with proper inheritance - FIXED FIELD MAPPING
interface JwtPayload extends jwt.JwtPayload {
  userId?: string; // Optional for backward compatibility
  id?: string; // New field name
  email: string;
  tokenType: string;
  isPasswordSet?: boolean;
}

interface AuthenticatedRequest extends Request {
  user: User;
}

// Enhanced token extraction with debugging
function extractToken(authHeader: string | undefined): string | null {
  if (!authHeader) {
    console.log("❌ No authorization header found");
    return null;
  }

  if (!authHeader.startsWith("Bearer ")) {
    console.log(
      "❌ Invalid authorization header format:",
      authHeader.substring(0, 20) + "..."
    );
    return null;
  }

  const token = authHeader.split(" ")[1];
  console.log("🎫 Token extracted, length:", token?.length || 0);
  return token;
}

// Helper function to get user ID from payload - HANDLES BOTH FIELD NAMES
function getUserId(payload: JwtPayload): string | null {
  // Try the new 'id' field first, then fall back to 'userId'
  const userId = payload.id || payload.userId;

  if (!userId) {
    console.error("❌ No user ID found in token payload:", {
      hasId: !!payload.id,
      hasUserId: !!payload.userId,
      payloadKeys: Object.keys(payload),
    });
    return null;
  }

  console.log(
    "✅ User ID extracted:",
    userId,
    "from field:",
    payload.id ? "id" : "userId"
  );
  return userId;
}

// Middleware for setup-only routes (password setting)
export async function setupAuthMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  console.log("🔧 Setup auth middleware called for:", req.method, req.path);

  const token = extractToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ error: "Unauthorized - No valid token provided" });
    return;
  }

  try {
    // Debug token before verification
    console.log("🔍 Debugging token before setup verification:");
    debugToken(token);

    // Check if token is blacklisted
    const isBlacklisted = await tokenBlacklistService.isTokenBlacklisted(token);
    if (isBlacklisted) {
      console.log("🚫 Token is blacklisted");
      res.status(401).json({ error: "User is logged out" });
      return;
    }

    const payload = verifyJwt<JwtPayload>(token);
    console.log("✅ Setup token verified:", {
      userId: getUserId(payload),
      tokenType: payload.tokenType,
    });

    // Verify this is a setup token
    if (payload.tokenType !== "setup") {
      console.log(
        "❌ Invalid token type for setup operation:",
        payload.tokenType
      );
      res.status(403).json({ error: "Invalid token type for this operation" });
      return;
    }

    // Attach user payload to request object with normalized userId
    const normalizedPayload = {
      ...payload,
      userId: getUserId(payload), // Ensure userId is available
    };
    (req as any).user = normalizedPayload;
    console.log("✅ Setup authentication successful");

    next();
  } catch (error: any) {
    console.error("❌ Setup authentication error:", {
      name: error.name,
      message: error.message,
      expiredAt: error.expiredAt,
      currentTime: new Date().toISOString(),
    });

    // Provide specific error messages
    if (error.name === "TokenExpiredError") {
      res.status(401).json({
        error: "Token has expired",
        expiredAt: error.expiredAt,
        currentTime: new Date().toISOString(),
      });
    } else {
      res.status(401).json({ error: "Invalid or expired token" });
    }
  }
}

export async function setupAuthTwoMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  console.log("🔧 Setup auth two middleware called for:", req.method, req.path);

  const token = extractToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ error: "Unauthorized - No valid token provided" });
    return;
  }

  try {
    // Debug token before verification
    console.log("🔍 Debugging token before setup two verification:");
    debugToken(token);

    // Check if token is blacklisted
    const isBlacklisted = await tokenBlacklistService.isTokenBlacklisted(token);
    if (isBlacklisted) {
      console.log("🚫 Token is blacklisted");
      res.status(401).json({ error: "User is logged out" });
      return;
    }

    const payload = verifyJwt<JwtPayload>(token);
    console.log("✅ Setup two token verified:", {
      userId: getUserId(payload),
      tokenType: payload.tokenType,
    });

    // Attach user payload to request object with normalized userId
    const normalizedPayload = {
      ...payload,
      userId: getUserId(payload), // Ensure userId is available
    };
    (req as any).user = normalizedPayload;
    console.log("✅ Setup two authentication successful");

    next();
  } catch (error: any) {
    console.error("❌ Setup two authentication error:", {
      name: error.name,
      message: error.message,
      expiredAt: error.expiredAt,
      currentTime: new Date().toISOString(),
    });

    if (error.name === "TokenExpiredError") {
      res.status(401).json({
        error: "Token has expired",
        expiredAt: error.expiredAt,
        currentTime: new Date().toISOString(),
      });
    } else {
      res.status(401).json({ error: "Invalid or expired token" });
    }
  }
}

// Middleware for API access (requires completed registration) - FIXED USER ID ISSUE
export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  console.log("🔐 Auth middleware called for:", req.method, req.path);

  const token = extractToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ error: "Unauthorized - No valid token provided" });
    return;
  }

  try {
    // Debug token before verification
    console.log("🔍 Debugging token before auth verification:");
    debugToken(token);

    // Check if token is blacklisted - CRITICAL FOR LOGOUT
    const isBlacklisted = await tokenBlacklistService.isTokenBlacklisted(token);
    if (isBlacklisted) {
      console.log("🚫 Token is blacklisted");
      res.status(401).json({ error: "User is logged out" });
      return;
    }

    const payload = verifyJwt<JwtPayload>(token);

    // FIXED: Extract user ID properly
    const userId = getUserId(payload);
    if (!userId) {
      console.log("❌ No user ID found in token payload");
      res.status(401).json({ error: "Invalid token - missing user ID" });
      return;
    }

    console.log("✅ Access token verified:", {
      userId: userId,
      tokenType: payload.tokenType,
      isPasswordSet: payload.isPasswordSet,
      exp: payload.exp,
      timeUntilExpiry: payload.exp
        ? payload.exp - Math.floor(Date.now() / 1000)
        : "N/A",
    });

    // Check token type - must be access token
    if (payload.tokenType !== "access") {
      console.log(
        "❌ Invalid token type for auth operation:",
        payload.tokenType
      );
      res.status(403).json({
        error: "Please complete registration and login to access this resource",
      });
      return;
    }

    // Check if password is set from the token payload
    console.log("🔍 Checking password set status:", payload.isPasswordSet);
    if (!payload.isPasswordSet) {
      console.log("❌ Password not set");
      res.status(403).json({
        error: "Please complete account setup to access this resource",
      });
      return;
    }

    // FIXED: Use the extracted userId instead of payload.userId
    const user = await prisma.user.findUnique({
      where: { id: userId }, // ✅ Now uses the correct user ID
    });

    if (!user) {
      console.log("❌ User not found in database:", userId);
      res.status(404).json({ error: "User not found" });
      return;
    }

    // Check if user is blocked
    if (user.isBlocked) {
      console.log("🚫 User is blocked:", userId);
      res.status(403).json({
        error: "Your account has been blocked. Please contact support.",
      });
      return;
    }

    // Attach user with normalized payload
    const normalizedPayload = {
      ...payload,
      userId: userId, // Ensure userId is available for downstream code
    };
    (req as any).user = normalizedPayload;
    console.log("✅ Full authentication successful for user:", userId);

    next();
  } catch (error: any) {
    console.error("❌ Authentication error:", {
      name: error.name,
      message: error.message,
      expiredAt: error.expiredAt,
      currentTime: new Date().toISOString(),
      path: req.path,
      method: req.method,
    });

    // res.status(401).json({ error: "Invalid or expired token" });
    // if (error.name === 'TokenExpiredError') {
    //   res.status(401).json({
    //     error: 'Token has expired',
    //     expiredAt: error.expiredAt,
    //     currentTime: new Date().toISOString(),
    //     message: 'Please refresh your token or login again'
    //   });
    // }
    //  if (error.name === 'JsonWebTokenError') {
    //   res.status(401).json({ error: 'Invalid token format or signature' });
    // } else {
    // }
  }
}
