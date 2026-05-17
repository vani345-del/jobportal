import { PartialType } from '@nestjs/mapped-types';
import { UpsertEventCategoryDto } from './upsert-event-category.dto';

export class UpdateEventCategoryDto extends PartialType(
  UpsertEventCategoryDto,
) {}
