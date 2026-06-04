import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(relativeTime);

const RELATIVE_LABEL_PATTERN = /^(today|recently posted|\d+[dwmo]\sago)$/i;
const EXPLICIT_ZONE_PATTERN = /(Z|[+-]\d{2}:?\d{2})$/i;
const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/;
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type RelativeTimeStyle = 'short' | 'long';

export interface RelativeTimeOptions {
  style?: RelativeTimeStyle;
  fallback?: string;
  nowMs?: number;
}

export interface LocalDateFormatOptions {
  timeZone?: string;
  format?: string;
  fallback?: string;
}

function normalizeTimestampString(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return trimmed;
  }

  if (DATE_ONLY_PATTERN.test(trimmed)) {
    return `${trimmed}T00:00:00Z`;
  }

  const isoLike = trimmed.replace(' ', 'T');
  if (!ISO_TIMESTAMP_PATTERN.test(isoLike)) {
    return trimmed;
  }

  const millisecondPrecision = isoLike.replace(/(\.\d{3})\d+/, '$1');
  const normalizedOffset = millisecondPrecision.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');

  if (EXPLICIT_ZONE_PATTERN.test(normalizedOffset)) {
    return normalizedOffset;
  }

  return `${normalizedOffset}Z`;
}

export function getViewerTimeZone(fallback = 'UTC'): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone) {
      return zone;
    }
  } catch {
    // Ignore browser timezone errors and use fallback.
  }

  return fallback;
}

export function parseUtcTimestamp(value: unknown): dayjs.Dayjs | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    const parsedDate = dayjs(value).utc();
    return parsedDate.isValid() ? parsedDate : null;
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return null;
    }

    const milliseconds = Math.abs(value) < 1_000_000_000_000 ? value * 1000 : value;
    const parsedNumber = dayjs(milliseconds).utc();
    return parsedNumber.isValid() ? parsedNumber : null;
  }

  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (/^-?\d{10}$/.test(trimmed)) {
    const parsedSeconds = dayjs.unix(Number(trimmed)).utc();
    return parsedSeconds.isValid() ? parsedSeconds : null;
  }

  if (/^-?\d{13}$/.test(trimmed)) {
    const parsedMilliseconds = dayjs(Number(trimmed)).utc();
    return parsedMilliseconds.isValid() ? parsedMilliseconds : null;
  }

  const normalized = normalizeTimestampString(trimmed);
  const parsed = dayjs.utc(normalized);
  if (parsed.isValid()) {
    return parsed;
  }

  const fallbackParsed = dayjs(normalized).utc();
  return fallbackParsed.isValid() ? fallbackParsed : null;
}

export function formatUtcToLocal(value: unknown, options: LocalDateFormatOptions = {}): string {
  const {
    timeZone = getViewerTimeZone('UTC'),
    format = 'DD MMM, hh:mm A',
    fallback = '',
  } = options;

  const parsed = parseUtcTimestamp(value);
  if (!parsed) {
    return fallback;
  }

  return parsed.tz(timeZone).format(format);
}

export function formatRelativeTime(value: unknown, options: RelativeTimeOptions = {}): string {
  const {
    style = 'short',
    fallback = 'Recently posted',
    nowMs = Date.now(),
  } = options;

  if (typeof value === 'string' && RELATIVE_LABEL_PATTERN.test(value.trim())) {
    return value.trim();
  }

  const parsed = parseUtcTimestamp(value);
  if (!parsed) {
    return fallback;
  }

  const diffMs = nowMs - parsed.valueOf();
  if (diffMs < 0) {
    return parsed.from(dayjs(nowMs));
  }

  const nowDate = dayjs(nowMs).utc().startOf('day');
  const postedDate = parsed.utc().startOf('day');
  const days = nowDate.diff(postedDate, 'day');

  if (style === 'short') {
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days}d ago`;

    if (days < 30) {
      const weeks = Math.floor(days / 7);
      return `${weeks}w ago`;
    }

    const months = Math.floor(days / 30);
    if (months < 12) return `${months}mo ago`;

    const years = Math.floor(days / 365);
    return `${years}y ago`;
  }

  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;

  if (days < 30) {
    const weeks = Math.floor(days / 7);
    if (weeks === 1) return '1 week ago';
    return `${weeks} weeks ago`;
  }

  const months = Math.floor(days / 30);
  if (months === 1) return '1 month ago';
  if (months < 12) return `${months} months ago`;

  const years = Math.floor(days / 365);
  if (years === 1) return '1 year ago';
  return `${years} years ago`;
}