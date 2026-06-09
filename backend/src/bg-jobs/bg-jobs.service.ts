import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class BgJobsService implements OnModuleInit {
  private readonly logger = new Logger(BgJobsService.name);
  private cachedToken: string | null = null;
  private inflightToken: Promise<string> | null = null;
  private misconfigured = false;
  private missingVars: string[] = [];

  private readonly apiUrl: string;
  private readonly email: string;
  private readonly password: string;
  private readonly timeoutMs = 30_000; // upstream timeout

  constructor(private readonly config: ConfigService) {
    this.apiUrl = String(config.get('BG_JOBS_API_URL') || '').trim();
    this.email = String(config.get('BG_JOBS_EMAIL') || '').trim();
    this.password = String(config.get('BG_JOBS_PASSWORD') || '').trim();
    this.missingVars = (
      [
        ['BG_JOBS_API_URL', this.apiUrl],
        ['BG_JOBS_EMAIL', this.email],
        ['BG_JOBS_PASSWORD', this.password],
      ] as const
    )
      .filter(([, v]) => !v)
      .map(([k]) => k);
    this.misconfigured = this.missingVars.length > 0;
  }

  onModuleInit() {
    // Requirement 5.3: validate configuration and log errors for missing env vars
    if (this.misconfigured) {
      this.logger.error(
        `bg-jobs misconfigured: missing env var(s) ${this.missingVars.join(', ')}`,
      );
    }
  }

  /**
   * Get BG-Jobs authentication token.
   * Implements single-flight refresh to prevent concurrent auth calls.
   * Caches token in memory only.
   */
  async getToken(): Promise<string> {
    // Return cached token if available
    if (this.cachedToken) {
      return this.cachedToken;
    }

    // Return in-flight token request if one exists (single-flight refresh)
    if (this.inflightToken) {
      return this.inflightToken;
    }

    // Requirement 3.4: single-flight refresh
    this.inflightToken = (async () => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
      try {
        const resp = await fetch(`${this.apiUrl}/api/auth/token`, {
          method: 'POST',
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ Email: this.email, Password: this.password }),
        });
        if (!resp.ok) {
          throw new Error(`auth ${resp.status}`);
        }
        const data: any = await resp.json();
        // Try multiple possible token field names
        const token = String(
          data?.token ??
            data?.Token ??
            data?.access_token ??
            data?.AccessToken ??
            '',
        );
        if (!token) {
          throw new Error('auth response missing token');
        }
        // Requirement 3.2: cache token in memory only
        this.cachedToken = token;
        return token;
      } finally {
        clearTimeout(timer);
        this.inflightToken = null;
      }
    })();

    return this.inflightToken;
  }

  clearCachedToken(): void {
    this.cachedToken = null;
    this.logger.log('Cleared expired BG Jobs token from cache');
  }
}
