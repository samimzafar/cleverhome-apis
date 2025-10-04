import { IUserRepository } from '../../../domain/repositories/user.repository';
import { User } from '../../../domain/entities/user.entity';
import { randomUUID } from 'crypto';

export class CreateUserUseCase {
  constructor(private readonly userRepo: IUserRepository) {}

  async execute(data: { email: string; name?: string }) {
    const existing = await this.userRepo.findByEmail(data.email);
    if (existing) throw new Error('User already exists');

    const user = User.create({
      id: randomUUID(),
      email: data.email,
      name: data.name,
    });

    return this.userRepo.create(user);
  }
}
