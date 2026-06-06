import {
  IsString,
  IsNumber,
  IsArray,
  IsOptional,
  IsIn,
  Min,
  Max,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';

/**
 * DTO for searching jobs with comprehensive filtering, sorting, and pagination
 * Maps to the api.get_jobs() stored procedure parameters
 */
export class SearchJobsDto {
  @IsOptional()
  @IsString()
  searchString?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value.split(',').filter((v) => v.trim() !== '');
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  @IsString({ each: true })
  jobMode?: string[];

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value.split('|').filter((v) => v.trim() !== '');
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  @IsString({ each: true })
  locations?: string[];

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value.split(',').filter((v) => v.trim() !== '');
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  @IsString({ each: true })
  classifications?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  salaryMin?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  salaryMax?: number;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value.split(',').filter((v) => v.trim() !== '');
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  @IsString({ each: true })
  workAuth?: string[];

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value.split('|').filter((v) => v.trim() !== '');
    return Array.isArray(value)
      ? value.map((v) => String(v))
      : [String(value)];
  })
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value
        .split(',')
        .map((v) => parseInt(v.trim(), 10))
        .filter((v) => !isNaN(v));
    return Array.isArray(value)
      ? value.map((v) => parseInt(v, 10))
      : [parseInt(value, 10)];
  })
  @IsArray()
  @IsNumber({}, { each: true })
  industries?: number[];

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value
        .split(',')
        .map((v) => parseInt(v.trim(), 10))
        .filter((v) => !isNaN(v));
    return Array.isArray(value)
      ? value.map((v) => parseInt(v, 10))
      : [parseInt(value, 10)];
  })
  @IsArray()
  @IsNumber({}, { each: true })
  companies?: number[];

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value
        .split(',')
        .map((v) => parseInt(v.trim(), 10))
        .filter((v) => !isNaN(v));
    return Array.isArray(value)
      ? value.map((v) => parseInt(v, 10))
      : [parseInt(value, 10)];
  })
  @IsArray()
  @IsNumber({}, { each: true })
  jobRoles?: number[];

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value.split(',').filter((v) => v.trim() !== '');
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  @IsString({ each: true })
  jobLevels?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  experienceMin?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  experienceMax?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  companySizeMin?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  companySizeMax?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  postedWithinDays?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  p_hours?: number;


  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value.split(',').filter((v) => v.trim() !== '');
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  @IsString({ each: true })
  investmentStage?: string[];

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value.split(',').filter((v) => v.trim() !== '');
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  @IsString({ each: true })
  employmentType?: string[];

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true || value === 1 || value === '1')
      return true;
    if (value === 'false' || value === false || value === 0 || value === '0')
      return false;
    return undefined;
  })
  responsive?: boolean;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string')
      return value
        .split(',')
        .map((v) => parseInt(v.trim(), 10))
        .filter((v) => !isNaN(v));
    return Array.isArray(value)
      ? value.map((v) => parseInt(v, 10))
      : [parseInt(value, 10)];
  })
  @IsArray()
  @IsNumber({}, { each: true })
  jobCategory?: number[];

  @IsOptional()
  @IsString()
  @IsIn(['post_date', 'salary_max', 'experience_years', 'job_title'])
  sortColumn?: string = 'post_date';

  @IsOptional()
  @IsString()
  @IsIn(['ASC', 'DESC'])
  sortOrder?: string = 'DESC';

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  pageNo?: number = 1;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number = 20;
}

/**
 * Interface for job data with nested company information
 */
export interface JobWithCompany {
  // Job fields
  id: number;
  apiJobId: string;
  jobLink: string;
  jobTitle: string;
  jobDescription: string;
  experienceYears: number;
  postDate: Date;
  city: string;
  state: string;
  country: string;
  salaryMin: number;
  salaryMax: number;
  salaryCurrency: string;
  skills: string[];
  jobWorkMode: string;
  jobLevel: string;
  workAuthorization: string;
  easyApply: boolean;
  jobBenefits: string;
  requirements: string;
  responsibilities: string;
  role: string;
  industry: string;

  // Nested company object
  company: {
    id: number;
    companyName: string;
    logoUrl: string;
    companySize: string;
    companyIndustry: string;
    website: string;
    description: string;
  };
}

/**
 * Response interface for job search endpoint
 */
export interface SearchJobsResponse {
  success: boolean;
  jobs: JobWithCompany[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  status: {
    code: number;
    message: string;
  };
}
