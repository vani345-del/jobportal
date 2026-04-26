import { IsArray, IsInt, ArrayMinSize } from 'class-validator';

/**
 * DTO for bulk delete operations
 *
 * Validates bulk delete input with the following rules:
 * - ids: required, array of integers, at least 1 ID
 */
export class BulkDeleteDto {
  @IsArray()
  @IsInt({ each: true })
  @ArrayMinSize(1, { message: 'At least one ID must be provided' })
  ids: number[];
}
