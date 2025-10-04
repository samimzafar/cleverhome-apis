import { Request, Response } from "express";
import { prisma } from "../../../../../config/Prisma/prisma";
import { PrismaOtpRepository } from "../../../infrastructure/repositories/prisma-otp.repository";
import { PrismaRefreshTokenRepository } from "../../../infrastructure/repositories/prisma-refresh-token.repository";
import { MailService } from "../../../../../services/mail.service";
import { TokenBlacklistService } from "../../../../../services/token-blacklist.service";
import { RequestOtpUseCase } from "../../../application/usecases/auth/request-otp.usecase";
import { VerifyOtpUseCase } from "../../../application/usecases/auth/verify-otp.usecase";
import { SetPasswordUseCase } from "../../../application/usecases/auth/set-password.usecase";
import { LoginUseCase } from "../../../application/usecases/auth/login-user.usecase";
import { RefreshTokenUseCase } from "../../../application/usecases/auth/refresh-token.usecase";
import { LogoutUseCase } from "../../../application/usecases/auth/logout.usecase";
import { LogoutAllDevicesUseCase } from "../../../application/usecases/auth/logout-from-all-devices.uscase";
import { ForgotPasswordRequestOtpUseCase } from "../../../application/usecases/auth/forgot-password.request-otp.usecase";
import { ForgotPasswordVerifyOtpUseCase } from "../../../application/usecases/auth/forgot-password.verify.usecase";
import { ForgotPasswordResetUseCase } from "../../../application/usecases/auth/forgot-password.reset.usecase";
import { SetPasswordUpdatedUseCase } from "../../../application/usecases/auth/set-password-update.usecase";
import {
  RequestOtpSchema,
  VerifyOtpSchema,
  SetPasswordSchema,
  LoginSchema,
  RefreshTokenSchema,
  LogoutSchema,
  RequestDeleteOtpSchema,
  VerifyDeleteOtpSchema,
  ForgotPassswordRequestOtpSchema,

  DeleteUserAccountSchema,

} from "../dtos/auth.dto";
import { ForgotPasswordResetSchema } from "../dtos/forget-password.dto";
// import { RefreshFcmTokenSchema } from '../dtos/auth.dto';
// import { RefreshFcmTokenUseCase } from '../../../application/refresh-fcm-token.usecase';

import { PrismaAddressRepository } from "../../../infrastructure/repositories/address.repository";
import { RequestDeleteOtpUseCase } from "../../../application/usecases/auth/request-delete-otp.usecase";
import { VerifyDeleteOtpUseCase } from "../../../application/usecases/auth/verify-delete-otp.usecase";
import { DeleteUserAccountUseCase } from "../../../application/usecases/auth/delete-user-account.usecase";
import { PrismaUserRepository } from "../../../infrastructure/repositories/prisma-user.repository";
// import { ClearFcmTokenUseCase } from '../../../application/delete-fcm-token.usecase';

// Initialize repositories and services
const otpRepo = new PrismaOtpRepository();
const refreshTokenRepo = new PrismaRefreshTokenRepository();
const tokenBlacklistService = new TokenBlacklistService();

const addressRepo = new PrismaAddressRepository(); // Add this line
const userRepo = new PrismaUserRepository();

const mailer = new MailService();

/**
 * Request OTP handler
 *
 * Handles requests to send an OTP code for email verification
 */
export const requestOtpHandler = async (req: Request, res: Response) => {
  try {
    const { email, plan, initialPlanType } = RequestOtpSchema.parse(req.body);

    const useCase = new RequestOtpUseCase(otpRepo, mailer);
    const result = await useCase.execute(email, plan, initialPlanType);
    res.status(200).json(result);
  } catch (e: any) {
    res.status(400).json({ error: e.errors?.[0]?.message || e.message });
  }
};

/**
 * Verify OTP handler
 *
 * Handles verification of OTP codes for email verification
 */
export const verifyOtpHandler = async (req: Request, res: Response) => {
  try {
    const { email, otp } = VerifyOtpSchema.parse(req.body);

    const useCase = new VerifyOtpUseCase(otpRepo);
    const result = await useCase.execute(email, otp);
    res.status(200).json(result);
  } catch (e: any) {
    res.status(400).json({ error: e.errors?.[0]?.message || e.message });
  }
};

/**
 * Set Password handler
 *
 * Handles setting a user's password after email verification
 * Returns access and refresh tokens
 */
export const setPasswordHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { password } = SetPasswordSchema.parse(req.body);
    const user = (req as any).user;

    const useCase = new SetPasswordUseCase();
    const result = await useCase.execute(user.id, password);

    if (result) {
      const setPasswordUpdatedUseCase = new SetPasswordUpdatedUseCase(
        refreshTokenRepo
      );
      const resultToken = await setPasswordUpdatedUseCase.execute(
        user.email,
        password,
        req
      );
      res.status(200).json(resultToken);
    } else {
      res.status(400).json({ error: "Password update failed unexpectedly." });
    }
  } catch (e: any) {
    res.status(400).json({ error: e.errors?.[0]?.message || e.message });
  }
};

/**
 * Login handler
 *
 * Handles user login with email and password
 * Returns access and refresh tokens
 */
export const loginHandler = async (req: Request, res: Response) => {
  try {
    const { email, password, deviceToken, deviceType, timezone } =
      LoginSchema.parse(req.body);

    const useCase = new LoginUseCase(refreshTokenRepo, addressRepo);
    const result = await useCase.execute(
      email,
      password,
      req,
      deviceToken,
      deviceType,
      timezone
    );
    res.status(200).json(result);
  } catch (e: any) {
    res.status(400).json({ error: e.errors?.[0]?.message || e.message });
  }
};

/**
 * Refresh Token handler
 *
 * Handles refresh token requests to get new access/refresh tokens
 */
export const refreshTokenHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { refreshToken } = RefreshTokenSchema.parse(req.body);

    const useCase = new RefreshTokenUseCase(
      refreshTokenRepo,
      tokenBlacklistService
    );
    const result = await useCase.execute(refreshToken, req);

    res.status(200).json(result);
  } catch (e: any) {
    res.status(401).json({ error: e.errors?.[0]?.message || e.message });
  }
};

/**
 * Forgot Password Reset handler
 *
 * Handles password reset after OTP verification
 * Also revokes all existing refresh tokens for security
 */
export const forgotPasswordResetHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { newPassword } = ForgotPasswordResetSchema.parse(req.body);
    const user = (req as any).user;

    if (!user || !user.id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Update password
    const passwordResetUseCase = new ForgotPasswordResetUseCase();
    const passwordResult = await passwordResetUseCase.execute(
      user.id,
      newPassword
    );

    if (passwordResult) {
      // For security, revoke all existing refresh tokens
      const logoutAllUseCase = new LogoutAllDevicesUseCase(refreshTokenRepo);
      await logoutAllUseCase.execute(user.id);

      // Issue new tokens - Note: device token will be cleared for security
      // User will need to login again with their device
      const setPasswordUpdatedUseCase = new SetPasswordUpdatedUseCase(
        refreshTokenRepo
      );
      const tokenResult = await setPasswordUpdatedUseCase.execute(
        user.email,
        newPassword,
        req
      );

      res.status(200).json({
        ...tokenResult,
        message:
          "Password reset successful. Please login again on your device for push notifications.",
      });
    } else {
      res.status(400).json({ error: "Password reset failed unexpectedly" });
    }
  } catch (e: any) {
    res.status(400).json({ error: e.errors?.[0]?.message || e.message });
  }
};
/**
 * Logout handler
 *
 * Handles user logout by blacklisting the access token
 * and revoking the refresh token if provided
 */
export const logoutHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    // Get token from the Authorization header
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.split(" ")[1];

    if (!accessToken) {
      res.status(400).json({ error: "No access token provided" });
      return;
    }

    // Parse request body, but don't fail if refresh token is missing
    const parsedBody = LogoutSchema.safeParse(req.body);
    const refreshToken = parsedBody.success
      ? parsedBody.data.refreshToken
      : undefined;

    // Execute logout use case
    const useCase = new LogoutUseCase(refreshTokenRepo, tokenBlacklistService);
    const result = await useCase.execute(accessToken, refreshToken);

    res.status(200).json({
      ...result,
      clearToken: true, // Inform client to clear tokens from storage
    });
  } catch (e: any) {
    res.status(400).json({ error: e.errors?.[0]?.message || e.message });
  }
};

/**


 * Forgot Password Request OTP handler
 * 
 * Handles requests for OTP codes for password reset
 */
export const forgotPasswordRequestOtpHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const { email } = ForgotPassswordRequestOtpSchema.parse(req.body);
    const useCase = new ForgotPasswordRequestOtpUseCase(otpRepo, mailer);
    const result = await useCase.execute(email);
    res.status(200).json(result);
  } catch (e: any) {
    res.status(400).json({ error: e.errors?.[0]?.message || e.message });
  }
};

/**
 * Forgot Password Verify OTP handler
 *
 * Handles verification of OTP codes for password reset
 */
export const forgotPasswordVerifyOtpHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const { email, otp } = VerifyOtpSchema.parse(req.body);
    const useCase = new ForgotPasswordVerifyOtpUseCase(otpRepo);
    const result = await useCase.execute(email, otp);
    res.status(200).json(result);
  } catch (e: any) {
    res.status(400).json({ error: e.errors?.[0]?.message || e.message });
  }
};

export const requestDeleteOtpHandler = async (req: Request, res: Response) => {
  try {
    const { email } = RequestDeleteOtpSchema.parse(req.body);
    const useCase = new RequestDeleteOtpUseCase(mailer);
    const result = await useCase.execute(email);
    res.status(200).json(result);
  } catch (error: any) {
    res
      .status(400)
      .json({ error: error.errors?.[0]?.message || error.message });
  }
};

export const verifyDeleteOtpHandler = async (req: Request, res: Response) => {
  try {
    const { email, otp } = VerifyDeleteOtpSchema.parse(req.body);
    const useCase = new VerifyDeleteOtpUseCase();
    const result = await useCase.execute(email, otp);
    res.status(200).json(result);
  } catch (error: any) {
    res
      .status(400)
      .json({ error: error.errors?.[0]?.message || error.message });
  }
};

/**
 * Get Active Sessions handler
 *
 * Returns a list of all active sessions for the authenticated user
 */
export const getActiveSessionsHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = (req as any).user;

    if (!user || !user.id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Get active sessions from refresh tokens
    const sessions = await prisma.refreshToken.findMany({
      where: {
        userId: user.id,
        isRevoked: false,
        expiresAt: {
          gt: new Date(), // Not expired
        },
      },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        issuedAt: true,
        expiresAt: true,
      },
      orderBy: {
        issuedAt: "desc",
      },
    });

    res.status(200).json({
      sessions,
    });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
};

/**
 * Revoke Session handler
 *
 * Revokes a specific session for the authenticated user
 */
export const revokeSessionHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { sessionId } = req.params;
    const user = (req as any).user;

    if (!user || !user.id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Find the session
    const session = await prisma.refreshToken.findFirst({
      where: {
        id: sessionId,
        userId: user.id,
      },
    });

    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    // Revoke the session
    await prisma.refreshToken.update({
      where: { id: sessionId },
      data: { isRevoked: true },
    });

    res.status(200).json({
      message: "Session revoked successfully",
    });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
};

/**
 * Delete user account handler
 *
 * Permanently deletes the user's account and all associated data
 */
export const deleteUserAccountHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    // Get userId from authenticated user (set by authMiddleware)
    const userId = (req as any).user?.id;
    
    if (!userId) {
      res.status(401).json({ error: "User not authenticated" });
      return;
    }

    // Validate request body (allow empty body for DELETE requests)
    const validationResult = DeleteUserAccountSchema.safeParse(req.body || {});
    if (!validationResult.success) {
      res.status(400).json({ 
        error: validationResult.error.errors.map(e => e.message).join(', ') 
      });
      return;
    }

    const useCase = new DeleteUserAccountUseCase(userRepo);
    const result = await useCase.execute({ userId });
    
    res.status(200).json(result);
  } catch (e: any) {
    res.status(400).json({ error: e.errors?.[0]?.message || e.message });
  }
};
