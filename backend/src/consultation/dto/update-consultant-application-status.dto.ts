import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ConsultantApplicationStatus } from '../entities/consultant-application.entity';

export class UpdateConsultantApplicationStatusDto {
  @IsEnum(ConsultantApplicationStatus)
  status: ConsultantApplicationStatus;

  @IsOptional()
  @IsString()
  remarks?: string;
}
