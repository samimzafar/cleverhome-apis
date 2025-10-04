import { IUserRepository } from '../../../domain/repositories/user.repository';

export interface DeleteUserAccountRequest {
  userId: string;
}

export interface DeleteUserAccountResponse {
  message: string;
  deletedAt: Date;
}

export class DeleteUserAccountUseCase {
  constructor(private readonly userRepo: IUserRepository) {}

  async execute(request: DeleteUserAccountRequest): Promise<DeleteUserAccountResponse> {
    const { userId } = request;

    // Verify user exists before attempting deletion
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Perform complete account deletion
    await this.userRepo.deleteUserAccount(userId);

    return {
      message: 'User account deleted successfully. All associated data has been permanently removed.',
      deletedAt: new Date(),
    };
  }
}