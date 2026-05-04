import { Transform } from 'class-transformer';
import { IsArray, IsInt, ArrayMinSize } from 'class-validator';

/**
 * DTO for bulk delete operations
 *
 * Validates bulk delete input with the following rules:
 * - ids: required, array of integers, at least 1 ID
 */
export class BulkDeleteDto {
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value
          .map((item) => Number(item))
          .filter((item) => Number.isFinite(item))
      : value,
  )
  @IsArray()
  @IsInt({ each: true })
  @ArrayMinSize(1, { message: 'At least one ID must be provided' })
  ids: number[];
}
