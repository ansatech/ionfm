import { IsString } from 'class-validator';

export class ParseWoDto {
  @IsString()
  rawText!: string;
}
