import { IsNumber, IsString, IsNotEmpty, MaxLength, MinLength, IsOptional } from 'class-validator';

export class OptimizeResumeDto {
    @IsNumber()
    @IsNotEmpty()
    resume_id: number;

    @IsNumber()
    @IsNotEmpty()
    template_id: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    @MinLength(1)
    job_title: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(10000)
    @MinLength(50)
    job_description: string;

    @IsOptional()
    @IsNumber()
    job_id?: number;

    /** When coming from the Job Match flow, pass the job_match_result id so the
     *  AI optimizer can use the pre-computed analysis (missing skills, keywords)
     *  to produce more targeted improvements. */
    @IsOptional()
    @IsNumber()
    job_match_result_id?: number;
}
