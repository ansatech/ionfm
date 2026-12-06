import { IsEmail, IsInt, IsOptional, IsString, MinLength } from 'class-validator';

export class SendEmailDto {
  @IsOptional()
  @IsInt()
  accountId?: number;

  @IsEmail()
  to!: string;

  @IsString()
  @MinLength(1)
  subject!: string;

  @IsString()
  @MinLength(1)
  body!: string;
}
