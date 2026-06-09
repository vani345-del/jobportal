import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class SubmitSuggestionDto {
  @IsString()
  @MaxLength(100, { message: 'Name must not exceed 100 characters' })
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Reference link must not exceed 500 characters' })
  reference_link?: string;
}

export class UpdateSuggestionStatusDto {
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Name must not exceed 100 characters' })
  finalName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Slug must not exceed 100 characters' })
  finalSlug?: string;
}

export class UpdateConfigDto {
  @IsBoolean()
  allowUserSuggestions: boolean;
}
