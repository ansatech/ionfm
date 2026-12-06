import { Exclude, Expose, Type } from 'class-transformer';

export class UserResponseDto {
  @Expose()
  id!: number;

  @Expose()
  email!: string;

  @Expose()
  name!: string;

  @Expose()
  role!: string;

  @Expose()
  initials!: string;

  @Expose()
  avatarColor!: string;

  @Expose()
  engineerId?: number | null;

  @Exclude()
  passwordHash?: string;

  @Exclude()
  isActive?: boolean;

  @Exclude()
  createdAt?: Date;

  @Exclude()
  updatedAt?: Date;
}

export class AuthResponseDto {
  @Expose()
  access_token!: string;

  @Expose()
  sessionId!: string;

  @Expose()
  @Type(() => UserResponseDto)
  user!: UserResponseDto;
}
