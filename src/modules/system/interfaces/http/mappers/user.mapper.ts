import { User } from "../../../../user/domain/entities/user.entity";

export class UserMapper {
  static toDto(user: User): any {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName
    };
  }
}