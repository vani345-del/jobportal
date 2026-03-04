import { IsString, IsOptional, IsDateString, IsUrl, ValidateIf } from 'class-validator';

export class CreatePublicationDto {
    @IsOptional()
    @IsString()
    type?: string;

    @IsString()
    title: string;

    @IsOptional()
    @IsString()
    authors?: string;

    @IsOptional()
    @IsString()
    journal?: string;

    @IsOptional()
    @IsString()
    volume?: string;

    @IsOptional()
    @IsString()
    issue?: string;

    @IsOptional()
    @IsDateString()
    issue_date?: string; // ISO date string

    @IsOptional()
    @ValidateIf(o => o.url && o.url !== '')
    @IsUrl()
    url?: string;

    @IsOptional()
    @IsString()
    abstract?: string;
}
