import { IsNumber, IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateReportJobDto {
    @IsNumber()
    @IsNotEmpty()
    jobId: number;

    @IsString()
    @IsOptional()
    reportReason?: string;
}
