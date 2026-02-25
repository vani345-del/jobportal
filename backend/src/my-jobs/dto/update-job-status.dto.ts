import { IsEnum, IsOptional, IsBoolean } from 'class-validator';

export enum JobStatus {
    SAVED = 'saved',
    APPLIED = 'applied',
    INTERVIEWED = 'interviewed',
    OFFERED = 'offered',
    REJECTED = 'rejected',
}

export class UpdateJobStatusDto {
    @IsEnum(JobStatus)
    status: JobStatus;

    @IsOptional()
    @IsBoolean()
    value?: boolean; // For toggling saved status
}
