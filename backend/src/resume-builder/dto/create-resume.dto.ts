import { IsNumber, IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class CreateResumeDto {
    @IsNumber()
    @IsNotEmpty()
    template_id: number;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    headline?: string;

    @IsString()
    @IsOptional()
    @MaxLength(255)
    file_name?: string;
}
