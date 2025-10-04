import { Request, Response } from "express";
import { GetDeviceTokenUseCase } from "../../../application/usecases/auth/get-device-token.usecase";
import { UpdateDeviceTokenUseCase } from "../../../application/usecases/auth/update-device-token.usecase";
import { PrismaUserRepository } from "../../../infrastructure/repositories/prisma-user.repository";
import {
  UpdateDeviceTokenDto,
  DeviceTokenResponseDto,
  DeviceTokenOperationResponseDto,
} from "../dtos/device-token.dto";

const userRepository = new PrismaUserRepository();
const getDeviceTokenUseCase = new GetDeviceTokenUseCase(userRepository);
const updateDeviceTokenUseCase = new UpdateDeviceTokenUseCase(userRepository);

// Get device token handler
export const getDeviceTokenHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        success: false,
        error: "Authentication required",
      });
      return;
    }

    const deviceInfo = await getDeviceTokenUseCase.execute(userId);

    const response: DeviceTokenResponseDto = {
      success: true,
      data: {
        deviceToken: deviceInfo?.deviceToken || null,
        deviceType: deviceInfo?.deviceType || null,
      },
    };

    res.status(200).json(response);
  } catch (error: any) {
    console.error("Error getting device token:", error);
    res.status(400).json({
      success: false,
      error: error.message || "Failed to get device token",
    });
  }
};

// Update device token handler
export const updateDeviceTokenHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        success: false,
        error: "Authentication required",
      });
      return;
    }

    // Validate request body
    const validationResult = UpdateDeviceTokenDto.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({
        success: false,
        error: validationResult.error.errors.map((e) => e.message).join(", "),
      });
      return;
    }

    const { deviceToken, deviceType } = validationResult.data;

    await updateDeviceTokenUseCase.execute(userId, deviceToken, deviceType);

    const response: DeviceTokenOperationResponseDto = {
      success: true,
      message: "Device token updated successfully",
    };

    res.status(200).json(response);
  } catch (error: any) {
    console.error("Error updating device token:", error);
    res.status(400).json({
      success: false,
      error: error.message || "Failed to update device token",
    });
  }
};
