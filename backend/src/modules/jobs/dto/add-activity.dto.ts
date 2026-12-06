import { IsString } from 'class-validator';

export class AddActivityDto {
  @IsString()
  message!: string;
}
