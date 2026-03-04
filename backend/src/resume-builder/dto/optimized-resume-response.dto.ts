import { IsNumber, IsString, IsBoolean, IsArray, IsOptional, MaxLength, ValidateNested, ArrayMaxSize } from 'class-validator';
import { Type } from 'class-transformer';
import {
    PersonalInfoDto,
    ExperienceDto,
    EducationDto,
    ProjectDto,
    CertificationDto,
} from './update-resume.dto';

export class OptimizedResumeResponseDto {
    @IsNumber()
    id: number;

    @IsString()
    @MaxLength(200)
    headline: string;

    @IsString()
    @MaxLength(5000)
    about: string;

    @ValidateNested()
    @Type(() => PersonalInfoDto)
    personal_info: PersonalInfoDto;

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ExperienceDto)
    @ArrayMaxSize(50)
    experiences: ExperienceDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => EducationDto)
    @ArrayMaxSize(20)
    educations: EducationDto[];

    @IsArray()
    @IsString({ each: true })
    @ArrayMaxSize(100)
    skills: string[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ProjectDto)
    @ArrayMaxSize(50)
    projects: ProjectDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CertificationDto)
    @ArrayMaxSize(50)
    certifications: CertificationDto[];

    @IsNumber()
    template_id: number;

    @IsBoolean()
    is_manual: boolean;
}
