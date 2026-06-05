import { Transform } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';

const isDomainOrSubdomain = (hostname: string, domain: string): boolean => {
  return hostname === domain || hostname.endsWith(`.${domain}`);
};

const normalizeOptionalProfileUrl = (
  value: unknown,
  expectedDomain: string,
): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    if (!isDomainOrSubdomain(parsed.hostname.toLowerCase(), expectedDomain)) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
};

export class CreateSelfMarketingOrderDto {
  /** Payment gateway session / order id — used for verification */
  @IsString()
  stripe_payment_id: string;

  /** Plan identifier, e.g. 'self_marketing_225' */
  @IsString()
  plan: string;

  /** Amount in USD cents (e.g. 22500 for $225) */
  amount_cents: number;

  @IsOptional()
  @IsString()
  resume_url?: string;

  @IsOptional()
  @IsString()
  cover_letter_url?: string;

  @IsOptional()
  @Transform(({ value }) => normalizeOptionalProfileUrl(value, 'linkedin.com'))
  @IsString()
  linkedin?: string;

  @IsOptional()
  @Transform(({ value }) => normalizeOptionalProfileUrl(value, 'github.com'))
  @IsString()
  github?: string;
}
