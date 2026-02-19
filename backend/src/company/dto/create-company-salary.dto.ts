import { IsString, IsNumber, IsOptional, IsBoolean, IsDateString, IsNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCompanySalaryDto {
    @IsNotEmpty()
    @IsNumber()
    company_id: number;

    @IsOptional()
    @IsNumber()
    job_role_id?: number;

    @IsNotEmpty()
    @IsString()
    job_title: string;

    @IsOptional()
    @IsString()
    department?: string;

    @IsOptional()
    @IsString()
    office_location?: string;

    @IsOptional()
    @IsNumber()
    total_experience_years?: number;

    @IsOptional()
    @IsNumber()
    total_company_experience?: number;

    @IsOptional()
    @IsString()
    employment_type?: string;

    @IsOptional()
    @IsBoolean()
    is_current_employee?: boolean;

    @IsOptional()
    @IsString()
    gender?: string;

    // Fixed Compensation
    @IsOptional()
    @IsNumber()
    fixed_amount: number;

    @IsOptional()
    @IsString()
    fixed_period: string;

    @IsOptional()
    @IsString()
    fixed_currency: string;

    // Variable Compensation
    @IsOptional()
    @IsNumber()
    variable_amount: number;

    @IsOptional()
    @IsString()
    variable_period: string;

    @IsOptional()
    @IsString()
    variable_currency: string;

    // Additional Compensation (JSON String or Array)
    // Incoming from frontend might be array, we need to stringify it in service or transform here.
    // Assuming frontend sends array, we can use IsOptional and handle conversion.
    @IsOptional()
    additional_pay: any;

    @IsOptional()
    @IsDateString()
    working_period_start?: Date;

    @IsOptional()
    @IsDateString()
    working_period_end?: Date;

    @IsOptional()
    @IsBoolean()
    is_anonymous?: boolean;

    @IsOptional()
    @IsNumber()
    display_preference?: number; // 1 = total_value, 2 = breakdown

    @IsOptional()
    @IsNumber()
    total_annual_comp?: number;

    @IsOptional()
    @IsBoolean()
    is_consent?: boolean;

    @IsOptional()
    @IsString()
    status?: string;

    @IsOptional()
    @IsNumber()
    moderated_by?: number;

    @IsOptional()
    @IsDateString()
    moderated_on?: Date;

    @IsOptional()
    @IsString()
    moderation_notes?: string;
}
