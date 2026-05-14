import {
    IsString,
    IsNumber,
    IsOptional,
    IsBoolean,
    IsArray,
    IsEmail,
    IsUrl,
    MaxLength,
    ValidateNested,
    ArrayMaxSize,
} from 'class-validator';
import { Type } from 'class-transformer';

export class PersonalInfoDto {
    @IsString()
    @IsOptional()
    @MaxLength(100)
    first_name?: string;

    @IsString()
    @IsOptional()
    @MaxLength(100)
    last_name?: string;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    headline?: string;

    @IsString()
    @IsOptional()
    @MaxLength(20)
    phone?: string;

    @IsEmail()
    @IsOptional()
    @MaxLength(255)
    email?: string;

    @IsString()
    @IsOptional()
    @MaxLength(255)
    linkedin?: string;

    @IsString()
    @IsOptional()
    @MaxLength(255)
    github?: string;

    @IsString()
    @IsOptional()
    @MaxLength(255)
    website?: string;

    @IsString()
    @IsOptional()
    @MaxLength(500)
    address?: string;
}

export class ExperienceDto {
    @IsNumber()
    @IsOptional()
    id?: number;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    company?: string;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    role?: string;

    @IsString()
    @IsOptional()
    @MaxLength(50)
    start_date?: string;

    @IsString()
    @IsOptional()
    @MaxLength(50)
    end_date?: string;

    @IsBoolean()
    @IsOptional()
    is_current?: boolean;

    @IsString()
    @IsOptional()
    @MaxLength(5000)
    description?: string;
}


export class EducationDto {
    @IsNumber()
    @IsOptional()
    id?: number;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    institution?: string;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    degree?: string;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    field_of_study?: string;

    @IsString()
    @IsOptional()
    @MaxLength(50)
    start_date?: string;

    @IsString()
    @IsOptional()
    @MaxLength(50)
    end_date?: string;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    location?: string;

    @IsString()
    @IsOptional()
    @MaxLength(10)
    gpa?: string;

    @IsString()
    @IsOptional()
    @MaxLength(2000)
    description?: string;
}

export class ProjectDto {
    @IsNumber()
    @IsOptional()
    id?: number;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    name?: string;

    @IsString()
    @IsOptional()
    @MaxLength(2000)
    description?: string;

    @IsString()
    @IsOptional()
    @MaxLength(255)
    url?: string;

    @IsString()
    @IsOptional()
    @MaxLength(50)
    start_date?: string;

    @IsString()
    @IsOptional()
    @MaxLength(50)
    end_date?: string;
}

export class CertificationDto {
    @IsNumber()
    @IsOptional()
    id?: number;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    name?: string;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    issuer?: string;

    @IsString()
    @IsOptional()
    @MaxLength(50)
    issue_date?: string;

    @IsString()
    @IsOptional()
    @MaxLength(50)
    expiry_date?: string;

    @IsString()
    @IsOptional()
    @MaxLength(100)
    credential_id?: string;

    @IsString()
    @IsOptional()
    @MaxLength(255)
    credential_url?: string;

    @IsString()
    @IsOptional()
    @MaxLength(2000)
    description?: string;
}

export class PublicationDto {
    @IsNumber()
    @IsOptional()
    id?: number;

    @IsString()
    @IsOptional()
    @MaxLength(300)
    title?: string;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    publisher?: string;

    @IsString()
    @IsOptional()
    @MaxLength(50)
    publication_date?: string;

    @IsString()
    @IsOptional()
    @MaxLength(500)
    url?: string;

    @IsString()
    @IsOptional()
    @MaxLength(3000)
    description?: string;
}

export class StructuredSkillDto {
    @IsString()
    name: string;

    @IsString()
    @IsOptional()
    @MaxLength(255)
    category?: string;

    @IsNumber()
    @IsOptional()
    rating?: number;
}


export class UpdateResumeDto {
    @IsString()
    @IsOptional()
    @MaxLength(200)
    headline?: string;

    @IsString()
    @IsOptional()
    @MaxLength(5000)
    about?: string;

    @IsString()
    @IsOptional()
    @MaxLength(255)
    file_name?: string;

    @IsString()
    @IsOptional()
    @MaxLength(100)
    font_name?: string;

    @ValidateNested()
    @Type(() => PersonalInfoDto)
    @IsOptional()
    personal_info?: PersonalInfoDto;

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ExperienceDto)
    @ArrayMaxSize(50)
    @IsOptional()
    experiences?: ExperienceDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => EducationDto)
    @ArrayMaxSize(20)
    @IsOptional()
    educations?: EducationDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => StructuredSkillDto)
    @ArrayMaxSize(100)
    @IsOptional()
    skills?: StructuredSkillDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ProjectDto)
    @ArrayMaxSize(50)
    @IsOptional()
    projects?: ProjectDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CertificationDto)
    @ArrayMaxSize(50)
    @IsOptional()
    certifications?: CertificationDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => PublicationDto)
    @ArrayMaxSize(50)
    @IsOptional()
    publications?: PublicationDto[];

    @IsNumber()
    @IsOptional()
    template_id?: number;

    @IsArray()
    @IsString({ each: true })
    @IsOptional()
    section_order?: string[];

    @IsArray()
    @IsString({ each: true })
    @ArrayMaxSize(50)
    @IsOptional()
    skills_category_order?: string[];
}
