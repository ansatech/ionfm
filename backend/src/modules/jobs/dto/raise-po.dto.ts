import { IsInt, IsNumber, IsString, Min } from 'class-validator';

export class RaisePoDto {
  @IsString()
  supplier!: string;

  @IsString()
  description!: string;

  @IsInt()
  @Min(1)
  qty!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;
}
