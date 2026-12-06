import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateEngineerDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  trade?: string;

  @IsOptional()
  @IsString()
  contactName?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsNumber()
  hourlyRate?: number;

  @IsOptional()
  @IsString()
  vanReg?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
