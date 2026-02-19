import { IsString, IsNumber, IsOptional, IsBoolean, IsNotEmpty } from 'class-validator';

export class CreateBenefitsSubmissionDto {
    @IsNumber()
    @IsNotEmpty()
    company_id: number;

    @IsNumber()
    @IsNotEmpty()
    job_role_id: number;

    @IsString()
    @IsOptional()
    department: string;

    @IsString()
    @IsOptional()
    office_location: string;

    @IsNumber()
    @IsOptional()
    total_experience_years: number;

    @IsNumber()
    @IsOptional()
    total_company_experience: number;

    @IsString()
    @IsOptional()
    gender: string;

    @IsString()
    @IsOptional()
    employment_type: string;

    @IsBoolean()
    @IsOptional()
    is_current_employee: boolean;

    @IsOptional()
    working_period_start?: string;

    @IsOptional()
    working_period_end?: string;

    @IsNumber()
    @IsNotEmpty()
    overall_benefits_rating: number;

    @IsString()
    @IsOptional()
    experience_text: string;

    @IsBoolean()
    @IsOptional()
    is_anonymous: boolean;

    // Individual Benefits (1=Yes, 0=No, 2=Not Sure)
    @IsNumber()
    @IsOptional()
    ben_child_care_facility: number;

    @IsNumber()
    @IsOptional()
    ben_office_cab_shuttle: number;

    @IsNumber()
    @IsOptional()
    ben_cafeteria: number;

    @IsNumber()
    @IsOptional()
    ben_festival_gifts: number;

    @IsNumber()
    @IsOptional()
    ben_office_gym: number;

    @IsNumber()
    @IsOptional()
    ben_performance_bonus: number;

    @IsNumber()
    @IsOptional()
    ben_mobile_bill_reimb: number;

    @IsNumber()
    @IsOptional()
    ben_annual_health_check: number;

    @IsNumber()
    @IsOptional()
    ben_life_insurance: number;

    @IsNumber()
    @IsOptional()
    ben_health_insurance: number;

    @IsNumber()
    @IsOptional()
    ben_gym_membership: number;

    @IsNumber()
    @IsOptional()
    ben_international_onsite: number;

    @IsNumber()
    @IsOptional()
    ben_softskill_training: number;

    @IsNumber()
    @IsOptional()
    ben_rewards_recognition: number;

    @IsNumber()
    @IsOptional()
    ben_prof_degree_assist: number;

    @IsBoolean()
    @IsNotEmpty()
    is_consent: boolean;
}
