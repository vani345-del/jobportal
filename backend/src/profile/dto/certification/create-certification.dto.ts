import { IsString, IsNotEmpty, IsOptional, IsDateString, IsUrl, ValidateIf } from 'class-validator';

export class CreateCertificationDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsString()
    @IsNotEmpty()
    issuer: string;

    @IsDateString()
    @IsNotEmpty()
    issue_date: string; // ISO date string

    @IsDateString()
    @IsOptional()
    expiry_date?: string; // ISO date string

    @IsString()
    @IsOptional()
    credential_id?: string;

    @IsString()
    @IsOptional()
    credential_url?: string;

    @IsOptional()
    @ValidateIf(o => o.pdf_url && o.pdf_url !== '')
    @IsUrl()
    pdf_url?: string;
}
