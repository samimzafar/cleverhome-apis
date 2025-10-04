import { Request, Response } from "express";
import { prisma } from "../../../../../config/Prisma/prisma";
import {
  uploadToS3,
  generatePresignedUrlFromKey,
} from "../../../../../utils/s3-upload";
import { ProfileUpdateSchema } from "../dtos/profile.dto";

// Allowed image file extensions (keep in sync with ProfileUpdateSchema)
const ALLOWED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export const updateProfileHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    // Check file validation first before other validations
    if (req.file) {
      // Validate file size
      if (req.file.size > MAX_FILE_SIZE) {
        res.status(400).json({
          error: `Profile image must be less than ${
            MAX_FILE_SIZE / (1024 * 1024)
          }MB`,
        });
        return;
      }

      // Validate file extension
      const filename = req.file.originalname;
      const ext = "." + filename.split(".").pop()?.toLowerCase();
      if (!ALLOWED_IMAGE_EXTENSIONS.includes(ext)) {
        res.status(400).json({
          error: `Only JPEG/PNG images allowed`,
        });
        return;
      }
    }

    // Validate the request body against our schema
    const validationResult = ProfileUpdateSchema.safeParse(req.body);

    if (!validationResult.success) {
      // If validation fails, return the first error message
      const errorMessage =
        validationResult.error.errors[0]?.message || "Invalid input data";
      res.status(400).json({ error: errorMessage });
      return;
    }

    // Extract validated data
    const { firstName, lastName } = validationResult.data;
    const user = req.user!;

    // Handle file upload if present
    let profileImage: string | undefined;
    let profileImageUrl: string | undefined;
    if (req.file) {
      profileImage = await uploadToS3(req.file);
      profileImageUrl = await generatePresignedUrlFromKey(profileImage);
    }

    // Update the user profile
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        firstName,
        lastName,
        // ✅ Store both profileImage (S3 key) and profileImageUrl (presigned URL) in DB
        ...(profileImage && { 
          profileImage: profileImage,
          profileImageUrl: profileImageUrl 
        }),
      },
    });

    const { password, ...userWithoutPassword } = updatedUser;

    // Return success response
    res.status(200).json({
      message: "Profile updated successfully",
      user: userWithoutPassword, // ✅ profileImageUrl is now included from DB
    });
  } catch (err: any) {
    console.error("Profile update error:", err);
    // Ensure we always return JSON, not HTML or other formats
    res
      .status(500)
      .json({ error: err.message || "An unexpected error occurred" });
  }
};