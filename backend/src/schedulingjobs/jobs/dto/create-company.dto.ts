import {
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsNotEmpty,
} from 'class-validator';

export class CreateCompanyDto {
  @IsOptional()
  @IsString()
  api_company_id?: string;

  @IsOptional()
  @IsNumber()
  company_size?: number;

  @IsNotEmpty()
  @IsString()
  company_name: string;

  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  @IsOptional()
  @IsNumber()
  industry_id?: number;

  @IsOptional()
  @IsString()
  about_company?: string;

  @IsOptional()
  @IsString()
  website?: string;

  @IsOptional()
  @IsString()
  career_page?: string;

  @IsOptional()
  @IsString()
  logo_url?: string;

  @IsOptional()
  @IsString()
  company_type?: string;
}
