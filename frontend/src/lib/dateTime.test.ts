import { describe, expect, it } from 'vitest';
import {
  formatRelativeTime,
  formatUtcToLocal,
  parseUtcTimestamp,
} from './dateTime';

describe('dateTime utility', () => {
  it('parses timezone-less ISO-like strings as UTC', () => {
    const parsed = parseUtcTimestamp('2026-04-08 12:30:45');
    expect(parsed?.toISOString()).toBe('2026-04-08T12:30:45.000Z');
  });

  it('parses unix second strings', () => {
    const parsed = parseUtcTimestamp('1712577600');
    expect(parsed?.toISOString()).toBe('2024-04-08T12:00:00.000Z');
  });

  it('formats UTC to a supplied local timezone', () => {
    const formatted = formatUtcToLocal('2026-04-08T12:00:00Z', {
      timeZone: 'Asia/Kolkata',
      format: 'YYYY-MM-DD HH:mm',
    });

    expect(formatted).toBe('2026-04-08 17:30');
  });

  it('formats relative time in short style', () => {
    const nowMs = Date.UTC(2026, 3, 8, 12, 0, 0);
    expect(formatRelativeTime('2026-04-07T12:00:00Z', { nowMs, style: 'short' })).toBe('1d ago');
    expect(formatRelativeTime('2026-04-05T12:00:00Z', { nowMs, style: 'short' })).toBe('3d ago');
  });

  it('formats relative time in long style', () => {
    const nowMs = Date.UTC(2026, 3, 8, 12, 0, 0);
    expect(formatRelativeTime('2026-04-01T12:00:00Z', { nowMs, style: 'long' })).toBe('1 week ago');
    expect(formatRelativeTime('2026-03-08T12:00:00Z', { nowMs, style: 'long' })).toBe('1 month ago');
  });

  it('keeps existing relative labels unchanged', () => {
    expect(formatRelativeTime('2d ago')).toBe('2d ago');
    expect(formatRelativeTime('Today')).toBe('Today');
  });
});