import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

/**
 * DTO for ATS resume analysis requests.
 * The ATS checker only analyzes an existing resume and does not modify it.
 */
export class AtsAnalyzeDto {
    @IsInt()
    @Min(1)
    resume_id: number;

    @IsString()
    @IsNotEmpty()
    job_title: string;

    @IsString()
    @IsNotEmpty()
    job_description: string;
}
