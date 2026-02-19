import { IsString, IsNumber, IsOptional, IsBoolean, IsNotEmpty, Min, Max } from 'class-validator';

export class CreateReviewDto {
    @IsNumber()
    @IsNotEmpty()
    company_id: number;

    @IsNumber()
    @IsNotEmpty()
    overall_rating: number;

    @IsString()
    @IsNotEmpty()
    employment_status: string;

    @IsOptional()
    employment_type: number | string;

    @IsString()
    @IsOptional()
    role: string;

    @IsNumber()
    @IsOptional()
    job_role_id: number;

    @IsNumber()
    @IsOptional()
    tenure_months: number;

    @IsString()
    @IsOptional()
    work_location: string;

    @IsNumber()
    @IsOptional()
    total_company_experience: number;

    @IsOptional()
    working_period_start: string;

    @IsOptional()
    working_period_end: string;

    @IsString()
    @IsNotEmpty()
    review_title: string; // Headline

    @IsString()
    @IsNotEmpty()
    pros: string;

    @IsString()
    @IsNotEmpty()
    cons: string;

    @IsNumber()
    @IsOptional()
    rating_career_growth: number;

    @IsNumber()
    @IsOptional()
    rating_compensation_benefits: number;

    @IsNumber()
    @IsOptional()
    rating_culture: number;

    @IsNumber()
    @IsOptional()
    diversity_inclusion: number;

    @IsNumber()
    @IsOptional()
    recommend_company: number; // 1 = Recommended, 2 = Neutral, 0 = Not Recommended

    @IsBoolean()
    @IsNotEmpty()
    is_consent: boolean;
}
