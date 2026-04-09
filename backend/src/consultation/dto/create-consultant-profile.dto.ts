import { IsBoolean, IsJSON, IsOptional, IsString } from 'class-validator';

export class CreateConsultantProfileDto {
  @IsOptional()
  @IsString()
  about_me?: string;

  @IsOptional()
  @IsJSON()
  carrer_journey?: string;

  @IsOptional()
  @IsBoolean()
  journey_through_resume?: boolean;
}

