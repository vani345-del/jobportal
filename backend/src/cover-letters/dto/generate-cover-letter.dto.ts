import { IsNumber, IsString, IsNotEmpty, MaxLength, IsOptional } from 'class-validator';

export class GenerateCoverLetterDto {
    @IsNumber()
    @IsNotEmpty()
    template_id: number;

    @IsNumber()
    @IsNotEmpty()
    resume_id: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    job_title: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    company_name: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(10000)
    job_description: string;

    @IsOptional()
    @IsNumber()
    job_id?: number;
}
