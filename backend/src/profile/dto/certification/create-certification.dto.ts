import { IsString, IsNotEmpty, IsOptional, IsDateString } from 'class-validator';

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
}
