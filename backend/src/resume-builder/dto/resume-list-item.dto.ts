import { IsNumber, IsString, IsDateString } from 'class-validator';

export class ResumeListItemDto {
    @IsNumber()
    id: number;

    @IsString()
    headline: string;

    @IsDateString()
    created_on: string;

    @IsDateString()
    updated_on: string;

    @IsNumber()
    completeness_percent: number;

    @IsString()
    template_name: string;
}
