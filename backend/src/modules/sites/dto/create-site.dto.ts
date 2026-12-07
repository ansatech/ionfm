import { IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';

export class CreateSiteDto {
  @IsInt()
  clientId!: number;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  postcode?: string;

  @IsOptional()
  @IsString()
  accessNotes?: string;

  @IsOptional()
  @IsString()
  openingHours?: string;

  @IsOptional()
  @IsString()
  contactName?: string;

  @IsOptional()
  @IsString()
  contactPhone?: string;

  @IsOptional()
  @IsString()
  contactEmail?: string;

  @IsOptional()
  @IsString()
  parkingNotes?: string;

  @IsOptional()
  @IsString()
  keysLocation?: string;

  @IsOptional()
  @IsBoolean()
  inductionRequired?: boolean;
}
