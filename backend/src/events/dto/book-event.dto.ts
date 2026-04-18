import { IsOptional, IsString, MaxLength } from 'class-validator';

export class BookEventDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  time_zone?: string;
}
