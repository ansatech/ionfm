import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class AddMaterialDto {
  @IsString()
  name!: string;

  @IsInt()
  @Min(1)
  qty!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @IsOptional()
  @IsString()
  source?: string;
}
