import { IsString, IsOptional, IsDateString, IsUrl, ValidateIf, IsNotEmpty, Matches } from 'class-validator';

export class CreatePublicationDto {
    @IsString({ message: 'type must be a string' })
    @IsNotEmpty({ message: 'type is required' })
    @Matches(/^\S+/, { message: 'type cannot be empty or just whitespace' })
    type: string;

    @IsString({ message: 'title must be a string' })
    @IsNotEmpty({ message: 'title is required' })
    @Matches(/^\S+/, { message: 'title cannot be empty or just whitespace' })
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
    @IsUrl({}, { message: 'url must be a valid URL address' })
    @ValidateIf((o) => o.url !== undefined && o.url !== null && o.url !== '')
    url?: string;

    @IsOptional()
    @IsString()
    abstract?: string;
}
