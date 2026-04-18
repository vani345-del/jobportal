import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpsertEventCategoryDto {
  @IsString()
  @MaxLength(80)
  category: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsString()
  icon?: string | null;

  @IsOptional()
  @IsString()
  image?: string | null;
}
