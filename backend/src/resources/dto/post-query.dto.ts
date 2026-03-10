import { IsOptional, IsString, IsNumber, IsEnum } from 'class-validator';

export class PostQueryDto {
  @IsOptional()
  @IsNumber()
  page?: number;

  @IsOptional()
  @IsNumber()
  limit?: number;

  @IsOptional()
  @IsEnum(['article', 'ranking', 'interview'])
  postType?: 'article' | 'ranking' | 'interview';

  @IsOptional()
  @IsString()
  status?: string; // removed strict enum to allow case-insensitive backend check

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsNumber()
  categoryId?: number;

  @IsOptional()
  @IsString()
  tag?: string;

  /** 'trending' → order by viewCount DESC instead of publishedAt DESC */
  @IsOptional()
  @IsEnum(['trending', 'latest'])
  sortBy?: 'trending' | 'latest';

  @IsOptional()
  @IsNumber()
  authorId?: number;
}
