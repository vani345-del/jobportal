import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

interface CacheRecord {
  value: string | null;
  expiresAt: number;
}

@Injectable()
export class EmailConfigService {
  private readonly logger = new Logger(EmailConfigService.name);
  private readonly cache = new Map<string, CacheRecord>();
  private readonly defaultCacheTtlMs = 60_000;

  constructor(private readonly dataSource: DataSource) {}

  async getValue(
    key: string,
    fallback: string | null = null,
  ): Promise<string | null> {
    const now = Date.now();
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.value;
    }

    let value: string | null = null;

    try {
      const rows: Array<{ value: string | null }> = await this.dataSource.query(
        `SELECT value FROM md.config_keys WHERE key = $1 LIMIT 1`,
        [key],
      );
      value = rows?.[0]?.value?.trim?.() || rows?.[0]?.value || null;
    } catch (error) {
      this.logger.warn(
        `Failed to read config key ${key} from md.config_keys: ${error?.message || error}`,
      );
    }

    if (!value) {
      const envFallback = process.env[key];
      if (envFallback) {
        value = envFallback;
      }
    }

    if (!value) {
      value = fallback;
    }

    this.cache.set(key, {
      value,
      expiresAt: now + this.defaultCacheTtlMs,
    });

    return value;
  }

  async getBoolean(key: string, fallback = false): Promise<boolean> {
    const raw = await this.getValue(key, fallback ? 'true' : 'false');
    if (!raw) return fallback;

    const normalized = String(raw).trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'n', 'off'].includes(normalized)) return false;

    return fallback;
  }

  async getNumber(key: string, fallback: number): Promise<number> {
    const raw = await this.getValue(key, String(fallback));
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  clearCache(): void {
    this.cache.clear();
  }
}
