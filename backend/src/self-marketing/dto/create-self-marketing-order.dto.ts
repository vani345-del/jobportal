import { IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateSelfMarketingOrderDto {
  /** Payment gateway session / order id — used for verification */
  @IsString()
  stripe_payment_id: string;

  /** Plan identifier, e.g. 'self_marketing_400' */
  @IsString()
  plan: string;

  /** Amount in USD cents (e.g. 40000 for $400) */
  amount_cents: number;

  @IsOptional()
  @IsString()
  resume_url?: string;

  @IsOptional()
  @IsString()
  cover_letter_url?: string;

  @IsOptional()
  @IsUrl()
  linkedin?: string;

  @IsOptional()
  @IsString()
  github?: string;
}
