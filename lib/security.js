import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

/** Hash a password with scrypt. Format: scrypt$N$r$p$salt$hash */
export async function hashPassword(password) {
    if (typeof password !== 'string' || password.length < 10) {
        throw new Error('Password must be at least 10 characters.');
    }
    const salt = crypto.randomBytes(16);
    const derived = await scrypt(password.normalize('NFKC'), salt, SCRYPT.keylen, {
        N: SCRYPT.N,
        r: SCRYPT.r,
        p: SCRYPT.p,
        maxmem: 128 * SCRYPT.N * SCRYPT.r * 2,
    });
    return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), derived.toString('base64')].join('$');
}

export async function verifyPassword(password, stored) {
    try {
        const [scheme, N, r, p, saltB64, hashB64] = String(stored || '').split('$');
        if (scheme !== 'scrypt') return false;
        const salt = Buffer.from(saltB64, 'base64');
        const expected = Buffer.from(hashB64, 'base64');
        const derived = await scrypt(String(password).normalize('NFKC'), salt, expected.length, {
            N: Number(N),
            r: Number(r),
            p: Number(p),
            maxmem: 256 * Number(N) * Number(r) * 2,
        });
        return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    } catch {
        return false;
    }
}

/** Constant-time-ish comparison for tokens. */
export function safeEqual(a, b) {
    const left = Buffer.from(String(a || ''));
    const right = Buffer.from(String(b || ''));
    if (left.length !== right.length || left.length === 0) return false;
    return crypto.timingSafeEqual(left, right);
}

export function sha256(value) {
    return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** Keep only http(s) and relative URLs. Blocks javascript:, data:, vbscript:. */
export function safeUrl(value, { allowMailto = true, allowRelative = true } = {}) {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    if (allowRelative && (raw.startsWith('/') || raw.startsWith('#') || /^[\w.-]+\.(html|pdf)$/i.test(raw))) {
        if (raw.startsWith('//')) return '';
        return raw;
    }
    try {
        const url = new URL(raw);
        if (url.protocol === 'https:' || url.protocol === 'http:') return url.toString();
        if (allowMailto && url.protocol === 'mailto:') return url.toString();
        return '';
    } catch {
        return '';
    }
}

export function sanitizeText(value, max = 5000) {
    return String(value ?? '').replace(/\u0000/g, '').slice(0, max).trim();
}

/** Split comma or newline separated list into clean unique strings. */
export function splitList(value, max = 200) {
    return String(value ?? '')
        .split(/[\n,]/)
        .map((item) => sanitizeText(item, max))
        .filter(Boolean)
        .slice(0, 40);
}

export const STATUSES = ['draft', 'published', 'unpublished'];
export function normalizeStatus(value) {
    return STATUSES.includes(value) ? value : 'draft';
}
