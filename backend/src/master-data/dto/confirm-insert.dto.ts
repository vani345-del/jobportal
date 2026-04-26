import { IsString } from 'class-validator';

/**
 * DTO for confirming bulk upload insert
 *
 * Validates confirmation input with the following rules:
 * - sessionToken: required, string token from validation step
 */
export class ConfirmInsertDto {
  @IsString()
  sessionToken: string;
}
