import Hashids from 'hashids';

const LEGACY_ID_PREFIX = 'e_';
const STRING_ID_PREFIX = 's_';
const ROUTE_ID_SALT = (import.meta as any).env?.VITE_ROUTE_ID_SALT || 'careerpanda-route-id-v1';
// 24-char lowercase hex output to look like MongoDB ObjectId style.
const hashids = new Hashids(ROUTE_ID_SALT, 24, 'abcdef0123456789');

function toBase64Url(value: string): string {
    const base64 = btoa(value);
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): string {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/');
    const neededPadding = (4 - (padded.length % 4)) % 4;
    const withPadding = padded + '='.repeat(neededPadding);
    return atob(withPadding);
}

export function encodeId(id: string | number | null | undefined): string {
    if (id === null || id === undefined) {
        return '';
    }

    const raw = String(id);
    if (!raw) {
        return '';
    }

    if (/^\d+$/.test(raw)) {
        return hashids.encode(Number(raw));
    }

    return `${STRING_ID_PREFIX}${toBase64Url(raw)}`;
}

export function decodeId(encodedId: string | null | undefined): string | null {
    if (!encodedId) {
        return null;
    }

    // Backward compatibility: support existing plain IDs in old/deep links.
    // Backward compatibility: support existing plain numeric IDs in old/deep links.
    if (/^\d+$/.test(encodedId)) {
        return encodedId;
    }

    // Backward compatibility: support older base64-style encoded links.
    if (encodedId.startsWith(LEGACY_ID_PREFIX)) {
        const legacyPayload = encodedId.slice(LEGACY_ID_PREFIX.length);
        if (!legacyPayload) {
            return null;
        }

        try {
            const decodedLegacy = fromBase64Url(legacyPayload);
            return decodedLegacy || null;
        } catch {
            return null;
        }
    }

    // String fallback format.
    if (encodedId.startsWith(STRING_ID_PREFIX)) {
        const payload = encodedId.slice(STRING_ID_PREFIX.length);
        if (!payload) {
            return null;
        }

        try {
            const decodedString = fromBase64Url(payload);
            return decodedString || null;
        } catch {
            return null;
        }
    }

    // Preferred professional format: Hashids.
    const decodedValues = hashids.decode(encodedId);
    if (decodedValues.length > 0) {
        return String(decodedValues[0]);
    }

    return null;
}

export function buildEncodedRoute(basePath: string, id: string | number | null | undefined): string {
    const encodedId = encodeId(id);
    return `${basePath}/${encodedId}`;
}
