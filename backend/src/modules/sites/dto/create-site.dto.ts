import { IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';
import { IsEmailOrBlank, IsPhone, IsUkPostcode } from '../../../common/validation';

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
  @IsUkPostcode()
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
  @IsPhone()
  contactPhone?: string;

  @IsOptional()
  @IsString()
  @IsEmailOrBlank()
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
