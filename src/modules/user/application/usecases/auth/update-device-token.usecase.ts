import { IUserRepository } from '../../../domain/repositories/user.repository';
import { FCMTokenValidator } from '../../../../../utils/FcmValidation';

export class UpdateDeviceTokenUseCase {
  constructor(private userRepository: IUserRepository) {}

  async execute(
    userId: string,
    deviceToken: string | null,
    deviceType?: 'ios' | 'android'
  ): Promise<void> {
    // Validate device token if provided
    if (deviceToken) {
      // Basic format validation (fast check)
      if (!FCMTokenValidator.isValidTokenFormat(deviceToken)) {
        throw new Error(
          "Invalid FCM token format. Token must be a valid Firebase Cloud Messaging token."
        );
      }

      // Firebase validation (thorough check) - skip for test tokens
      if (!FCMTokenValidator.isTestToken(deviceToken)) {
        console.log(`Performing Firebase validation for FCM token...`);
        const validation = await FCMTokenValidator.validateTokenWithFirebase(
          deviceToken
        );

        if (!validation.isValid) {
          console.error(`FCM token validation failed: ${validation.error}`);
          throw new Error(validation.error || "Invalid or expired FCM token");
        }

        console.log(`✅ FCM token validated successfully with Firebase`);
      } else {
        console.log(
          `✅ Test FCM token accepted (skipping Firebase validation)`
        );
      }
    }

    // Update device token in repository
    await this.userRepository.updateDeviceToken(userId, deviceToken, deviceType);
  }
} 