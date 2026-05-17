/**
 * Preview Campaign DTO
 *
 * DTO for campaign email template preview requests.
 *
 * @requirements 15.6
 */

import {
  IsString,
  IsOptional,
  IsEmail,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Request DTO for previewing a campaign email
 */
export class PreviewCampaignDto {
  /**
   * Email subject line to preview
   */
  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(150)
  subject?: string;

  /**
   * Email body content (HTML) to preview
   */
  @IsOptional()
  @IsString()
  bodyContent?: string;

  /**
   * Sample recipient name for placeholder replacement
   */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  sampleName?: string;

  /**
   * Sample recipient first name for placeholder replacement
   */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sampleFirstName?: string;

  /**
   * Sample recipient last name for placeholder replacement
   */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sampleLastName?: string;

  /**
   * Sample recipient email for placeholder replacement
   */
  @IsOptional()
  @IsEmail()
  sampleEmail?: string;
}

/**
 * Response DTO for campaign email preview
 */
export class PreviewCampaignResponseDto {
  /**
   * Rendered HTML content
   */
  html: string;

  /**
   * Rendered subject line
   */
  subject: string;

  /**
   * Plain text version (optional)
   */
  plainText?: string;
}
