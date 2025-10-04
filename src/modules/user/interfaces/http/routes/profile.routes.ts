import { Router } from "express";
import { updateProfileHandler } from "../controllers/profile.controller";
import { getProfileHandler } from "../controllers/get-profile.controller";
import {
  getDeviceTokenHandler,
  updateDeviceTokenHandler,
} from "../controllers/device-token.controller";
import { upload } from "../../../../../config/Multer/Multer";
import {
  authMiddleware,
  setupAuthMiddleware,
} from "../../../../../middleware/auth.middleware";

const router = Router();

/**
 * @swagger
 * /profile/update:
 *   put:
 *     summary: Update the authenticated user's profile information
 *     description: Updates user profile data including name and profile image. Supports multipart form data for file uploads. All fields are optional - only provided fields will be updated.
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 description: Updated first name of the user
 *                 example: "Rohan"
 *               lastName:
 *                 type: string
 *                 description: Updated last name of the user
 *                 example: "Sharma"
 *               profileImage:
 *                 type: string
 *                 format: binary
 *                 description: New profile image file (JPEG, PNG, or WebP, max 5MB)
 *           encoding:
 *             profileImage:
 *               contentType: image/jpeg, image/png, image/webp
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Profile updated successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       example: "550e8400-e29b-41d4-a716-446655440000"
 *                     firstName:
 *                       type: string
 *                       example: "Rohan"
 *                     lastName:
 *                       type: string
 *                       example: "Sharma"
 *                     profileImageUrl:
 *                       type: string
 *                       example: "https://example.com/profiles/updated-avatar.jpg"
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: "2024-01-15T12:30:00Z"
 *       400:
 *         description: Invalid input data, file upload error, or validation failure
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "File size exceeds maximum limit of 5MB"
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Authentication required"
 *       415:
 *         description: Unsupported file type for profile image
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Only JPEG, PNG, and WebP images are supported"
 */
router.put(
  "/update",
  authMiddleware,
  (req, res, next) => {
    upload.single("profileImage")(req, res, (err) => {
      if (err) {
        // Return a proper JSON error response
        return res.status(400).json({ error: err.message });
      }
      next();
    });
  },
  updateProfileHandler
);

/**
 * @swagger
 * /profile/:
 *   get:
 *     summary: Retrieve the authenticated user's profile information
 *     description: Returns comprehensive profile data including personal information, preferences, and account metadata for the authenticated user.
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       example: "550e8400-e29b-41d4-a716-446655440000"
 *                     firstName:
 *                       type: string
 *                       example: "Rohan"
 *                     lastName:
 *                       type: string
 *                       example: "Sharma"
 *                     email:
 *                       type: string
 *                       example: "rohan.sharma@example.com"
 *                     profileImageUrl:
 *                       type: string
 *                       example: "https://example.com/profiles/rohan-avatar.jpg"
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: "2024-01-10T08:00:00Z"
 *       401:
 *         description: Authentication required - invalid or missing bearer token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Authentication required"
 */
router.get("/", authMiddleware, getProfileHandler);

router.get("/device-token", authMiddleware, getDeviceTokenHandler);

router.put("/device-token", authMiddleware, updateDeviceTokenHandler);

export default router;
