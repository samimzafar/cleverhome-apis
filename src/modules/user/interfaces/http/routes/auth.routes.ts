import { RequestHandler, Router } from 'express';
import {
  requestOtpHandler,
  verifyOtpHandler,
  setPasswordHandler,
  loginHandler,
  forgotPasswordRequestOtpHandler,
  forgotPasswordVerifyOtpHandler,
  forgotPasswordResetHandler,
  refreshTokenHandler,
  logoutHandler,
  requestDeleteOtpHandler,
  verifyDeleteOtpHandler,
  deleteUserAccountHandler,
  // refreshFcmTokenHandler,
  // clearFcmTokenHandler,
} from '../controllers/auth.controller';
import { changePasswordHandler, updateEmailHandler } from '../controllers/user.controller';
import { authMiddleware, setupAuthMiddleware } from '../../../../../middleware/auth.middleware';
import {authLimiter} from '../../../../../middleware/rate-limit.middleware';

// import { TestController } from '../controllers/test.controllers'; 


const router = Router();
// const testController = new TestController();

router.post('/register/request-otp', authLimiter , requestOtpHandler);

/**
 * @swagger
 * /auth/register/verify-otp:
 *   post:
 *     summary: Verify OTP and get JWT token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, otp]
 *             properties:
 *               email:
 *                 type: string
 *               otp:
 *                 type: string
 *     responses:
 *       200:
 *         description: OTP verified and JWT returned
 *       400:
 *         description: Invalid or expired OTP
 */
router.post('/register/verify-otp', verifyOtpHandler);

/**
 * @swagger
 * /auth/register/set-password:
 *   post:
 *     summary: Set password after OTP verification
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [password]
 *             properties:
 *               password:
 *                 type: string
 *                 example: StrongPass@123
 *     responses:
 *       200:
 *         description: Password set successfully
 *       400:
 *         description: Unauthorized or invalid data
 */
router.post('/register/set-password', setupAuthMiddleware as RequestHandler, setPasswordHandler as RequestHandler);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login a user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 example: user@example.com
 *               password:
 *                 type: string
 *                 example: Passw0rd!
 *               deviceToken:
 *                 type: string
 *                 description: FCM device token for push notifications
 *                 example: "dGVzdC10b2tlbi0xMjM0NTY3ODkw..."
 *               deviceType:
 *                 type: string
 *                 enum: [ios, android]
 *                 description: Type of device
 *                 example: "ios"
 *               timezone:
 *                 type: string
 *                 description: User's timezone (defaults to America/Toronto)
 *                 example: "America/New_York"
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Login successful"
 *                 accessToken:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                 user:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     email:
 *                       type: string
 *                     firstName:
 *                       type: string
 *                     lastName:
 *                       type: string
 *                     timezone:
 *                       type: string
 *                       example: "America/Toronto"
 *                     # ... other user properties
 *       400:
 *         description: Invalid credentials or validation error
 */
router.post('/login', authLimiter , loginHandler);


/**
 * @swagger
 * /auth/refresh-token:
 *   post:
 *     summary: Refresh access token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: New access token issued
 *       401:
 *         description: Invalid or expired refresh token
 */
router.post('/refresh-token', refreshTokenHandler);

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Logout user and invalidate refresh token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Successfully logged out
 *       400:
 *         description: Invalid token or user
 */
router.post('/logout', logoutHandler);


/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     summary: Request OTP to reset password
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 example: user@example.com
 *     responses:
 *       200:
 *         description: OTP sent for password reset
 *       400:
 *         description: User not found
 */
router.post('/forgot-password', authLimiter ,forgotPasswordRequestOtpHandler);

/**
 * @swagger
 * /auth/forgot-password/verify:
 *   post:
 *     summary: Verify OTP for password reset
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, otp]
 *             properties:
 *               email:
 *                 type: string
 *               otp:
 *                 type: string
 *     responses:
 *       200:
 *         description: OTP verified, JWT issued
 *       400:
 *         description: Invalid OTP or user not found
 */
router.post('/forgot-password/verify', forgotPasswordVerifyOtpHandler);

/**
 * @swagger
 * /auth/forgot-password/reset:
 *   post:
 *     summary: Reset password (after OTP verified)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [password]
 *             properties:
 *               password:
 *                 type: string
 *                 example: NewPassword@123
 *     responses:
 *       200:
 *         description: Password updated successfully
 *       400:
 *         description: Unauthorized or invalid request
 */
router.post('/forgot-password/reset', authMiddleware, forgotPasswordResetHandler);


/**
 * @swagger
 * /user/change-password:
 *   post:
 *     summary: Change user password
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [oldPassword, newPassword, confirmPassword]
 *             properties:
 *               oldPassword:
 *                 type: string
 *                 example: CurrentPass123!
 *               newPassword:
 *                 type: string
 *                 example: NewStrongPass456@
 *               confirmPassword:
 *                 type: string
 *                 example: NewStrongPass456@
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Validation error or incorrect password
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post('/change-password', authMiddleware, changePasswordHandler);

router.post('/delete/request-otp', authLimiter, requestDeleteOtpHandler);
router.post('/delete/verify-otp', authLimiter, verifyDeleteOtpHandler);
// /**
//  * @swagger
//  * /auth/refresh-fcm-token:
//  *   put:
//  *     summary: Refresh FCM device token
//  *     tags: [Auth]
//  *     security:
//  *       - bearerAuth: []
//  *     requestBody:
//  *       required: true
//  *       content:
//  *         application/json:
//  *           schema:
//  *             type: object
//  *             required: [deviceToken, deviceType]
//  *             properties:
//  *               deviceToken:
//  *                 type: string
//  *                 example: "fcm_token_here"
//  *               deviceType:
//  *                 type: string
//  *                 enum: [ios, android]
//  *                 example: "android"
//  *     responses:
//  *       200:
//  *         description: FCM token updated successfully
//  *       400:
//  *         description: Invalid token or validation error
//  *       401:
//  *         description: Unauthorized
//  */
// router.put('/refresh-fcm-token', authMiddleware, refreshFcmTokenHandler);

// /**
//  * @swagger
//  * /auth/clear-fcm-token:
//  *   delete:
//  *     summary: Clear FCM device token
//  *     tags: [Auth]
//  *     security:
//  *       - bearerAuth: []
//  *     responses:
//  *       200:
//  *         description: FCM token cleared successfully
//  *       400:
//  *         description: No FCM token found for this user
//  *       401:
//  *         description: Unauthorized
//  *       404:
//  *         description: User not found
//  */
// router.delete('/clear-fcm-token', authMiddleware, clearFcmTokenHandler);

/**
 * @swagger
 * /auth/delete-account:
 *   delete:
 *     summary: Permanently delete user account and all associated data
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User account deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "User account deleted successfully. All associated data has been permanently removed."
 *                 deletedAt:
 *                   type: string
 *                   format: date-time
 *                   example: "2023-12-25T10:30:00Z"
 *       401:
 *         description: Unauthorized - User not authenticated
 *       400:
 *         description: Bad request or user not found
 *       500:
 *         description: Internal server error
 */
router.delete('/delete-account', authMiddleware, deleteUserAccountHandler);


// router.patch('/email', authMiddleware, updateEmailHandler);


export default router;
