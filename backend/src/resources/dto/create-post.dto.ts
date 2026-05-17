import {
  IsString,
  IsOptional,
  IsIn,
  IsBoolean,
  IsInt,
  IsUrl,
  IsArray,
  MaxLength,
  IsObject,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreatePostDto {
  @IsString()
  @MaxLength(500)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  slug?: string;

  @IsOptional()
  @IsString()
  excerpt?: string;

  @IsOptional()
  @IsString()
  contentHtml?: string;

  @IsOptional()
  @IsObject()
  contentJson?: Record<string, any>;

  @IsOptional()
  @IsString()
  thumbnailUrl?: string;

  @IsIn(['article', 'ranking', 'interview'])
  postType: 'article' | 'ranking' | 'interview';

  @IsOptional()
  @IsIn(['draft', 'published', 'archived'])
  status?: 'draft' | 'published' | 'archived';

  @IsOptional()
  @IsBoolean()
  enableComments?: boolean;

  @IsOptional()
  @IsIn(['free', 'basic', 'pro'])
  subscriptionPlan?: 'free' | 'basic' | 'pro';

  @IsOptional()
  @IsInt()
  year?: number;

  @IsOptional()
  @IsInt()
  readTimeMinutes?: number;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  categoryIds?: number[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categorySlugs?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tagSlugs?: string[];

  @IsOptional()
  @IsString()
  pdfUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  pdfLabel?: string;
}
