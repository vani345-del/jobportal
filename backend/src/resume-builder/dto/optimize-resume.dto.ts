import { IsNumber, IsString, IsNotEmpty, MaxLength, MinLength } from 'class-validator';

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
    @MaxLength(5000)
    @MinLength(50)
    job_description: string;
}
