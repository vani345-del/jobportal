import { config } from 'dotenv';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Client } = require('pg');

config();

type CompanyRow = {
  id: number;
  company_name: string;
  website: string | null;
  logo_url: string | null;
};

type CliOptions = {
  commit: boolean;
  limit: number;
  overwrite: boolean;
  strictReal: boolean;
};

function parseArgs(argv: string[]): CliOptions {
  const has = (flag: string) => argv.includes(flag);
  const value = (flag: string): string | undefined => {
    const idx = argv.indexOf(flag);
    return idx >= 0 ? argv[idx + 1] : undefined;
  };

  return {
    commit: has('--commit'),
    limit: Math.max(1, Number(value('--limit') || 500) || 500),
    overwrite: has('--overwrite'),
    strictReal: has('--strict-real'),
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms);
    promise
      .then((result) => {
        clearTimeout(timer);
        resolve(result);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function normalizeUrl(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    if (/^https?:\/\//i.test(trimmed)) return new URL(trimmed).toString();
    return new URL(`https://${trimmed}`).toString();
  } catch {
    return null;
  }
}

function extractDomain(value?: string | null): string | null {
  const normalized = normalizeUrl(value);
  if (!normalized) return null;

  try {
    const domain = new URL(normalized).hostname.replace(/^www\./i, '').toLowerCase();
    return domain || null;
  } catch {
    return null;
  }
}

function isLikelyBadLogo(url?: string | null): boolean {
  if (!url || !url.trim()) return true;
  const u = url.toLowerCase();

  return (
    u.includes('licdn.com') ||
    u.includes('/api/companies/logo-proxy') ||
    u.includes('example.com') ||
    u.includes('placeholder') ||
    u.includes('random') ||
    u.includes('default-logo') ||
    u.includes('dummy')
  );
}

function buildCandidates(domain: string): string[] {
  return [
    `https://logo.clearbit.com/${domain}`,
    `https://unavatar.io/${domain}`,
    `https://icons.duckduckgo.com/ip3/${domain}.ico`,
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
  ];
}

function absolutizeUrl(baseUrl: string, candidate: string): string | null {
  try {
    return new URL(candidate, baseUrl).toString();
  } catch {
    return null;
  }
}

function rankLogoCandidate(url: string, hint: string): number {
  const lowerUrl = url.toLowerCase();
  const lowerHint = hint.toLowerCase();
  let score = 0;

  if (lowerHint.includes('og:image')) score += 40;
  if (lowerHint.includes('twitter:image')) score += 30;
  if (lowerHint.includes('logo')) score += 25;
  if (lowerHint.includes('icon')) score += 10;

  if (lowerUrl.includes('logo')) score += 30;
  if (lowerUrl.includes('brand')) score += 15;
  if (lowerUrl.includes('favicon')) score -= 25;
  if (lowerUrl.endsWith('.svg')) score += 15;

  return score;
}

async function getOfficialWebsiteLogoCandidates(homepageUrl: string): Promise<string[]> {
  const response = await withTimeout(
    fetch(homepageUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    }),
    15000,
  );

  if (!response.ok) return [];
  const finalUrl = response.url || homepageUrl;
  const html = await response.text();

  const found: Array<{ url: string; score: number }> = [];
  const addCandidate = (value: string, hint: string) => {
    const absolute = absolutizeUrl(finalUrl, value);
    if (!absolute) return;
    const score = rankLogoCandidate(absolute, hint);
    found.push({ url: absolute, score });
  };

  const metaRe = /<meta[^>]+(?:property|name)=['\"]([^'\"]+)['\"][^>]+content=['\"]([^'\"]+)['\"][^>]*>/gi;
  for (const match of html.matchAll(metaRe)) {
    const key = (match[1] || '').toLowerCase();
    const value = (match[2] || '').trim();
    if (!value) continue;

    if (key === 'og:image' || key === 'twitter:image' || key.includes('logo')) {
      addCandidate(value, key);
    }
  }

  const linkRe = /<link[^>]+rel=['\"]([^'\"]+)['\"][^>]+href=['\"]([^'\"]+)['\"][^>]*>/gi;
  for (const match of html.matchAll(linkRe)) {
    const rel = (match[1] || '').toLowerCase();
    const href = (match[2] || '').trim();
    if (!href) continue;
    if (rel.includes('icon') || rel.includes('apple-touch-icon')) {
      addCandidate(href, `link:${rel}`);
    }
  }

  const imgRe = /<img[^>]+src=['\"]([^'\"]+)['\"][^>]*>/gi;
  for (const match of html.matchAll(imgRe)) {
    const src = (match[1] || '').trim();
    if (!src) continue;

    // Prefer image paths that look like branding assets.
    if (/logo|brand|mark/i.test(src)) {
      addCandidate(src, 'img:logo-like-path');
    }
  }

  const dedup = new Map<string, number>();
  for (const item of found) {
    const current = dedup.get(item.url);
    if (current === undefined || item.score > current) {
      dedup.set(item.url, item.score);
    }
  }

  return [...dedup.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([url]) => url);
}

async function looksLikeImage(url: string): Promise<boolean> {
  try {
    const response = await withTimeout(
      fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent': 'CareerPandaLogoBackfill/1.0',
          Accept: 'image/*,*/*;q=0.8',
        },
      }),
      12000,
    );

    if (!response.ok) return false;
    const type = (response.headers.get('content-type') || '').toLowerCase();
    return type.startsWith('image/');
  } catch {
    return false;
  }
}

async function findDomainFromCompanyName(companyName: string): Promise<string | null> {
  const q = `${companyName} official website`;
  const url = `https://duckduckgo.com/html/?q=${encodeURIComponent(q)}`;

  try {
    const response = await withTimeout(
      fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      }),
      15000,
    );
    if (!response.ok) return null;

    const html = await response.text();

    // DuckDuckGo redirect format with uddg param
    const redirectMatches = [...html.matchAll(/uddg=([^"&]+)/g)].map((m) => m[1]);
    const decoded = redirectMatches
      .map((s) => {
        try {
          return decodeURIComponent(s);
        } catch {
          return '';
        }
      })
      .filter(Boolean);

    const blocked = ['linkedin.com', 'wikipedia.org', 'facebook.com', 'instagram.com', 'x.com', 'twitter.com'];
    for (const candidate of decoded) {
      const domain = extractDomain(candidate);
      if (!domain) continue;
      if (blocked.some((b) => domain.endsWith(b))) continue;
      return domain;
    }

    return null;
  } catch {
    return null;
  }
}

async function chooseLogoUrl(company: CompanyRow, options: CliOptions): Promise<{ logo: string | null; domain: string | null; source: string }> {
  let domain = extractDomain(company.website);
  if (!domain) {
    domain = await findDomainFromCompanyName(company.company_name);
  }
  if (!domain) return { logo: null, domain: null, source: 'none' };

  const homepage = normalizeUrl(company.website) || `https://${domain}`;
  const officialCandidates = await getOfficialWebsiteLogoCandidates(homepage);
  for (const candidate of officialCandidates) {
    const ok = await looksLikeImage(candidate);
    if (ok) {
      return { logo: candidate, domain, source: 'official-site' };
    }
  }

  if (options.strictReal) {
    return { logo: null, domain, source: 'none' };
  }

  const candidates = buildCandidates(domain);
  for (const candidate of candidates) {
    const ok = await looksLikeImage(candidate);
    if (ok) {
      return { logo: candidate, domain, source: 'fallback-provider' };
    }
  }

  return { logo: null, domain, source: 'none' };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  console.log('Logo backfill options:', options);

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'careerpanda',
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

  await client.connect();

  try {
    const filterClause = options.overwrite
      ? ''
      : `
          AND (
            logo_url IS NULL
            OR TRIM(logo_url) = ''
            OR LOWER(logo_url) LIKE '%licdn.com%'
            OR LOWER(logo_url) LIKE '%/api/companies/logo-proxy%'
            OR LOWER(logo_url) LIKE '%example.com%'
            OR LOWER(logo_url) LIKE '%placeholder%'
            OR LOWER(logo_url) LIKE '%random%'
            OR LOWER(logo_url) LIKE '%default-logo%'
            OR LOWER(logo_url) LIKE '%dummy%'
          )
        `;

    const rowsResult = await client.query(
      `
        SELECT id, company_name, website, logo_url
        FROM api.companies
        WHERE company_name IS NOT NULL
          AND TRIM(company_name) <> ''
          ${filterClause}
        ORDER BY id ASC
        LIMIT $1
      `,
      [options.limit],
    );
    const rows = rowsResult.rows as CompanyRow[];

    let inspected = 0;
    let resolved = 0;
    let updated = 0;
    let skipped = 0;

    for (const row of rows) {
      inspected += 1;

      if (!options.overwrite && row.logo_url && !isLikelyBadLogo(row.logo_url)) {
        skipped += 1;
        continue;
      }

      const result = await chooseLogoUrl(row, options);
      if (!result.logo) {
        skipped += 1;
        console.log(`[SKIP] #${row.id} ${row.company_name} | no valid logo found`);
        continue;
      }

      resolved += 1;
      console.log(`[FOUND] #${row.id} ${row.company_name} | ${result.source} | ${result.domain} -> ${result.logo}`);

      if (options.commit) {
        await client.query(
          `UPDATE api.companies SET logo_url = $1 WHERE id = $2`,
          [result.logo, row.id],
        );
        updated += 1;
      }
    }

    console.log('--- LOGO BACKFILL SUMMARY ---');
    console.log(`Inspected: ${inspected}`);
    console.log(`Resolved: ${resolved}`);
    console.log(`Updated: ${updated}`);
    console.log(`Skipped: ${skipped}`);
    console.log(`Mode: ${options.commit ? 'COMMIT' : 'DRY-RUN'}`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Logo backfill failed:', err);
  process.exitCode = 1;
});
