import crypto from 'node:crypto';
import { config, nowIso, randomToken } from './config.js';
import { one, run } from './db.js';
import { safeEqual, sha256, verifyPassword } from './security.js';

const MAX_FAILED_PER_WINDOW = 8;
const WINDOW_MINUTES = 15;

export function clientIp(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length) return forwarded.split(',')[0].trim().slice(0, 64);
    return String(req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

export function sessionCookieOptions() {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.isProduction,
        path: '/',
        maxAge: config.sessionHours * 60 * 60 * 1000,
    };
}

export function recentFailureCount(ip) {
    const since = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000).toISOString();
    const row = one(
        'SELECT COUNT(*) AS c FROM login_attempts WHERE ip = ? AND success = 0 AND created_at >= ?',
        [ip, since],
    );
    return Number(row?.c || 0);
}

export function recordAttempt(ip, email, success) {
    run('INSERT INTO login_attempts (email, ip, success, created_at) VALUES (?, ?, ?, ?)', [
        String(email || '').slice(0, 200), ip, success ? 1 : 0, nowIso(),
    ]);
}

export async function authenticate(email, password) {
    const user = one('SELECT * FROM admin_users WHERE email = ?', [String(email || '').trim().toLowerCase()]);
    // Always run a hash comparison to reduce user-enumeration timing signal.
    const stored = user?.password_hash || 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
    const ok = await verifyPassword(String(password || ''), stored);
    return ok && user ? user : null;
}

export function createSession(user, req) {
    const token = randomToken(32);
    const csrf = randomToken(24);
    const expires = new Date(Date.now() + config.sessionHours * 60 * 60 * 1000).toISOString();
    run(
        `INSERT INTO sessions (admin_id, token_hash, csrf_token, created_at, expires_at, ip, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [user.id, sha256(token), csrf, nowIso(), expires, clientIp(req), String(req.headers['user-agent'] || '').slice(0, 300)],
    );
    run('UPDATE admin_users SET last_login_at = ? WHERE id = ?', [nowIso(), user.id]);
    return { token, csrf, expires };
}

export function readSession(token) {
    if (!token) return null;
    const row = one(
        `SELECT s.*, u.email, u.name FROM sessions s
         JOIN admin_users u ON u.id = s.admin_id
         WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?`,
        [sha256(token), nowIso()],
    );
    return row || null;
}

export function revokeSession(token) {
    if (!token) return;
    run('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?', [nowIso(), sha256(token)]);
}

export function revokeAllSessions(adminId, exceptToken) {
    run('UPDATE sessions SET revoked_at = ? WHERE admin_id = ? AND revoked_at IS NULL AND token_hash != ?', [
        nowIso(), adminId, exceptToken ? sha256(exceptToken) : '',
    ]);
}

export function cleanupSessions() {
    run('DELETE FROM sessions WHERE expires_at < ?', [nowIso()]);
}

/** Middleware: require a valid session for /admin and /api/admin routes. */
export function requireAdmin(req, res, next) {
    const session = req.session;
    if (!session) {
        if (req.path.startsWith('/api/')) {
            return res.status(401).json({ error: 'Authentication required' });
        }
        const next = encodeURIComponent(req.originalUrl || '/admin');
        return res.redirect(`/admin/login?next=${next}`);
    }
    req.admin = { id: session.admin_id, email: session.email, name: session.name };
    next();
}

/** Require a valid CSRF token for state-changing admin requests. */
export function requireCsrf(req, res, next) {
    if (!req.session) return res.status(401).json({ error: 'Authentication required' });
    const supplied = req.get('x-csrf-token') || req.body?._csrf;
    if (!safeEqual(supplied, req.session.csrf_token)) {
        return res.status(403).json({ error: 'Invalid or missing CSRF token' });
    }
    next();
}

export { MAX_FAILED_PER_WINDOW, WINDOW_MINUTES };

export function issueCsrfFor(session) {
    if (!session) return null;
    return session.csrf_token;
}

export function randomId() {
    return crypto.randomUUID();
}
