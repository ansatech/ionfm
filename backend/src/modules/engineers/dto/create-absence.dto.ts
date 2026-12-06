import { AbsenceType } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class CreateAbsenceDto {
  @IsString()
  date!: string;

  @IsEnum(AbsenceType)
  type!: AbsenceType;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
