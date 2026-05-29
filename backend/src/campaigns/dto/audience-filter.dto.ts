import { IsEnum, IsOptional, IsArray, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { TargetAudience } from '../entities';

/**
 * Coerce a query-string value into a string array.
 *
 * Express parses `?cities=a&cities=b` as `['a','b']`, but `?cities=a`
 * as the bare string `'a'`. With `enableImplicitConversion` the
 * built-in transform leaves single values as strings, which then fails
 * `@IsArray`. This shim accepts both shapes and trims whitespace so
 * downstream code can rely on a `string[]`.
 */
const toStringArray = ({ value }: { value: unknown }): string[] | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const arr = Array.isArray(value) ? value : [value];
  const out: string[] = [];
  for (const v of arr) {
    const s = String(v ?? '').trim();
    if (s) out.push(s);
  }
  return out.length > 0 ? out : undefined;
};

/**
 * DTO for audience filtering
 *
 * Used for estimating audience reach and filtering recipients.
 *
 * - targetAudience: optional, filter by user segment
 * - cities / states / countries: optional, structured location filtering. Each
 *   array OR-combines values within itself, and the three arrays AND together.
 *   Example: cities=["Hyderabad","Pune"] AND states=["Karnataka"] matches
 *   users whose city is Hyderabad OR Pune AND whose state is Karnataka.
 * - locations: legacy, kept for backwards compatibility. Matches against
 *   either `city` or the legacy `location` column. New callers should use
 *   `cities`/`states`/`countries`.
 */
export class AudienceFilterDto {
  @IsOptional()
  @IsEnum(TargetAudience, {
    message:
      'Target audience must be one of: all_users, active_subscribers, inactive_users',
  })
  targetAudience?: TargetAudience;

  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @IsString({ each: true })
  cities?: string[];

  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @IsString({ each: true })
  states?: string[];

  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @IsString({ each: true })
  countries?: string[];

  /** @deprecated use cities/states/countries instead */
  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @IsString({ each: true })
  locations?: string[];
}
