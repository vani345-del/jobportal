import { PartialType } from '@nestjs/mapped-types';
import { CreateCareerJobDto } from './create-career-job.dto';

export class UpdateCareerJobDto extends PartialType(CreateCareerJobDto) {}
