import { IsNumber, IsOptional, IsArray, Min, Max } from 'class-validator';

export class UpdateConsultationBenefitsDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  max_free_consultant?: number;

  @IsOptional()
  @IsNumber()
  consultant_category_id?: number | null;

  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  consult_services_ids?: number[] | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  max_discount?: number;
}
