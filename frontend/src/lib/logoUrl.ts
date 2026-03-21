const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function getApiOrigin(): string {
    try {
        return new URL(API_BASE).origin;
    } catch {
        if (typeof window !== 'undefined') {
            return window.location.origin;
        }
        return 'http://localhost:3000';
    }
}

function toProxyUrl(url: string): string {
    return `${getApiOrigin()}/api/companies/logo-proxy?url=${encodeURIComponent(url)}`;
}

function extractDomain(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const raw = value.trim();
    if (!raw) return null;

    try {
        const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        const { hostname } = new URL(normalized);
        return hostname.replace(/^www\./i, '').toLowerCase() || null;
    } catch {
        return null;
    }
}

export function normalizeLogoUrl(value: unknown): string | null {
    if (typeof value !== 'string') return null;

    const trimmed = value
        .trim()
        .replace(/^['\"]+|['\"]+$/g, '')
        .replace(/\\\//g, '/');
    if (!trimmed) return null;

    const lower = trimmed.toLowerCase();
    if (['null', 'undefined', 'n/a', 'na', 'none', '-'].includes(lower)) {
        return null;
    }

    if (trimmed.startsWith('data:image/')) {
        return trimmed;
    }

    let normalized = trimmed;

    if (normalized.startsWith('//')) {
        normalized = `https:${normalized}`;
    } else if (normalized.startsWith('/')) {
        normalized = `${getApiOrigin()}${normalized}`;
    } else if (/^www\./i.test(normalized) || /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(normalized)) {
        normalized = `https://${normalized}`;
    }

    try {
        const parsed = new URL(normalized);
        if (parsed.protocol === 'data:') {
            return normalized;
        }
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            // LinkedIn CDN logos are often hotlink-protected; serve through backend proxy.
            if (parsed.hostname.includes('licdn.com')) {
                return toProxyUrl(normalized);
            }
            return normalized;
        }
        return null;
    } catch {
        return null;
    }
}

type LogoCandidateInput = {
    logoUrl?: unknown;
    website?: unknown;
    careerPage?: unknown;
    secondaryLogoUrl?: unknown;
};

export function getLogoCandidates(input: LogoCandidateInput): string[] {
    const out: string[] = [];

    const add = (value: unknown) => {
        const normalized = normalizeLogoUrl(value);
        if (normalized && !out.includes(normalized)) {
            out.push(normalized);
        }
    };

    add(input.logoUrl);
    add(input.secondaryLogoUrl);

    const domain = extractDomain(input.website) || extractDomain(input.careerPage);
    if (domain) {
        const domainFallbacks = [
            `https://logo.clearbit.com/${domain}`,
            `https://unavatar.io/${domain}`,
            `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
        ];
        for (const candidate of domainFallbacks) {
            if (!out.includes(candidate)) {
                out.push(candidate);
            }
        }
    }

    return out;
}
