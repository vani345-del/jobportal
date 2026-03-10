import { IsNotEmpty, IsOptional, IsString, IsNumber } from 'class-validator';

export class CreateJobMatchDto {
    @IsOptional()
    @IsNumber()
    resumeId?: number;

    @IsOptional()
    @IsNumber()
    jobId?: number;

    @IsNotEmpty()
    @IsString()
    jobTitle: string;

    @IsNotEmpty()
    @IsString()
    jobDescription: string;

    @IsOptional()
    @IsString()
    jobDescriptionSource?: 'manual' | 'saved_job';

    @IsOptional()
    @IsString()
    companyName?: string;
}
