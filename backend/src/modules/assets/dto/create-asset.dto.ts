import { Type } from 'class-transformer';
import { IsArray, IsInt, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';

export class AssetPartDto {
  @IsString()
  n!: string;

  @IsNumber()
  @Min(0)
  q!: number;
}

export class AssetMediaDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  mimeType?: string;

  @IsString()
  dataUrl!: string;
}

/** Fields shared by add and edit. Dates are ISO strings; an empty string or null clears one. */
class AssetFieldsDto {
  @IsOptional()
  @IsString()
  manufacturer?: string | null;

  @IsOptional()
  @IsString()
  model?: string | null;

  @IsOptional()
  @IsString()
  serialNumber?: string | null;

  @IsOptional()
  @IsString()
  location?: string | null;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  condition?: string | null;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  ppmIntervalDays?: number;

  @IsOptional()
  @IsString()
  lastServiceAt?: string | null;

  @IsOptional()
  @IsString()
  nextServiceDue?: string | null;

  @IsOptional()
  @IsString()
  installDate?: string | null;

  @IsOptional()
  @IsString()
  warrantyUntil?: string | null;

  @IsOptional()
  @IsString()
  replaceBy?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AssetPartDto)
  parts?: AssetPartDto[];
}

export class CreateAssetDto extends AssetFieldsDto {
  @IsInt()
  siteId!: number;

  /** Left blank, the next free number (A901 onwards) is used. */
  @IsOptional()
  @IsString()
  assetTag?: string;

  @IsString()
  name!: string;

  /** The asset type, e.g. "Fire alarm panel". */
  @IsString()
  category!: string;

  /** A photo of the asset, saved as its main photo. */
  @IsOptional()
  @ValidateNested()
  @Type(() => AssetMediaDto)
  photo?: AssetMediaDto;
}

export class UpdateAssetDto extends AssetFieldsDto {
  @IsOptional()
  @IsInt()
  siteId?: number;

  @IsOptional()
  @IsString()
  assetTag?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  category?: string;

  /** The photo to show as the main photo; null goes back to the newest. */
  @IsOptional()
  @IsInt()
  mainPhotoId?: number | null;
}

export class AssetIdsDto {
  @IsArray()
  @IsInt({ each: true })
  assetIds!: number[];
}
