import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { config, paths, nowIso } from './lib/config.js';
import { getDb, getSettings, logActivity, one, run, all } from './lib/db.js';
import {
    authenticate, clientIp, createSession, readSession, requireAdmin, requireCsrf,
    recentFailureCount, recordAttempt, revokeAllSessions, revokeSession, sessionCookieOptions,
    MAX_FAILED_PER_WINDOW, WINDOW_MINUTES,
} from './lib/auth.js';
import { hashPassword, safeEqual, verifyPassword } from './lib/security.js';
import { makeUploader, storeUpload, removeMediaFile } from './lib/uploads.js';
import { renderPortfolio, loadPublicData } from './lib/render.js';
import { renderCv } from './lib/cv-render.js';
import { loginLayout, errorPage } from './lib/admin-ui.js';
import * as pages from './lib/admin-pages.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

getDb();

/* ------------------------------------------------------------------ */
/* security headers                                                    */
/* ------------------------------------------------------------------ */

const ADMIN_CSP = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
].join('; ');

const PUBLIC_CSP = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "form-action 'self' mailto:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
].join('; ');

app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', req.path.startsWith('/admin') || req.path.startsWith('/api/') ? ADMIN_CSP : PUBLIC_CSP);
    if (config.isProduction) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
});

/* ------------------------------------------------------------------ */
/* parsers                                                             */
/* ------------------------------------------------------------------ */

app.use(cookieParser());
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(express.json({ limit: '256kb' }));

app.use((req, res, next) => {
    const token = req.cookies?.[config.cookieName];
    req.sessionToken = token || null;
    req.session = token ? readSession(token) : null;
    if (token && !req.session) res.clearCookie(config.cookieName, { path: '/' });
    next();
});

/* ------------------------------------------------------------------ */
/* static assets (explicit allow-list, never the project root)         */
/* ------------------------------------------------------------------ */

const staticOptions = { index: false, dotfiles: 'deny', fallthrough: true, maxAge: config.isProduction ? '7d' : 0 };

app.use('/assets', express.static(path.join(paths.static, 'assets'), staticOptions));
app.use('/admin/assets', express.static(path.join(paths.static, 'admin', 'assets'), staticOptions));

for (const file of [
    'style.css', 'script.js', 'favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png',
    'icon-192.png', 'icon-512.png', 'og-image.jpg', 'site.webmanifest', 'robots.txt',
    'sitemap.xml', 'Rony-Ahmed-CV.pdf',
]) {
    app.get(`/${file}`, (req, res) => {
        const full = path.join(paths.static, file);
        if (!fs.existsSync(full)) return res.status(404).end();
        res.sendFile(full);
    });
}

// Uploaded media: never executed in a script context.
app.use('/uploads', (req, res, next) => {
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; object-src 'none'");
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    next();
}, express.static(paths.uploads, { index: false, dotfiles: 'deny', fallthrough: false, maxAge: '7d' }));

/* ------------------------------------------------------------------ */
/* public site                                                         */
/* ------------------------------------------------------------------ */

function maintenancePage() {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Undergoing maintenance</title><meta name="robots" content="noindex">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#06080a;color:#e8f0f7;
font-family:system-ui,sans-serif;text-align:center;padding:24px}code{color:#00ffc8;font-family:monospace}
h1{font-size:1.4rem;margin:0 0 8px}p{color:#8aa8bd;font-size:.9rem}</style></head>
<body><div><p><code>&gt; SITE.LOCKED</code></p><h1>Undergoing maintenance</h1>
<p>The portfolio is temporarily offline. Please check back shortly.</p></div></body></html>`;
}

app.get('/', (req, res, next) => {
    try {
        const settings = getSettings();
        const preview = req.query.preview === '1' && Boolean(req.session);
        if (settings.site_visible === '0' && !req.session) {
            return res.status(503).send(maintenancePage());
        }
        if (settings.site_visible === '0' && req.session) {
            res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        const data = loadPublicData({ preview });
        let html = renderPortfolio(data, { preview });
        if (preview) {
            html = html.replace(
                '<body id="top">',
                '<body id="top"><div style="padding:9px 16px;background:#ffd479;color:#241a00;font-family:monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase">Preview — drafts and unpublished items are visible. <a href="/admin" style="color:#241a00">Back to admin</a></div>',
            );
            res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        res.setHeader('Cache-Control', preview ? 'no-store' : 'public, max-age=60, must-revalidate');
        res.type('html').send(html);
    } catch (error) {
        next(error);
    }
});

app.get(['/cv.html', '/cv'], (req, res, next) => {
    try {
        const preview = req.query.preview === '1' && Boolean(req.session);
        if (preview) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.setHeader('Cache-Control', preview ? 'no-store' : 'public, max-age=60, must-revalidate');
        res.type('html').send(renderCv({ preview }));
    } catch (error) {
        next(error);
    }
});

/* ------------------------------------------------------------------ */
/* login / logout                                                      */
/* ------------------------------------------------------------------ */

function sameOrigin(req) {
    const origin = req.get('origin');
    if (!origin) return true; // same-site form posts may omit Origin
    try {
        const parsed = new URL(origin);
        return parsed.host === req.get('host');
    } catch {
        return false;
    }
}

app.get('/admin/login', (req, res) => {
    if (req.session) return res.redirect('/admin');
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send(loginLayout({
        info: req.query.loggedout ? 'You have been signed out.' : '',
        error: req.query.locked ? `Too many failed attempts. Try again in ${WINDOW_MINUTES} minutes.` : '',
        next: String(req.query.next || ''),
    }));
});

app.post('/admin/login', async (req, res) => {
    if (!sameOrigin(req)) return res.status(403).type('html').send(loginLayout({ error: 'Cross-origin request rejected.' }));

    // `req.body` is undefined when the request has no parseable body at all.
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 200);
    const password = String(req.body?.password || '');
    const ip = clientIp(req);

    if (recentFailureCount(ip) >= MAX_FAILED_PER_WINDOW) {
        return res.status(429).type('html').send(loginLayout({ error: `Too many failed attempts. Try again in ${WINDOW_MINUTES} minutes.` }));
    }

    if (!email || !password) {
        return res.status(400).type('html').send(loginLayout({ error: 'Email and password are required.', email }));
    }

    const user = await authenticate(email, password);
    recordAttempt(ip, email, Boolean(user));

    if (!user) {
        logActivity({ action: 'login:failed', entity: 'auth', detail: email, ip });
        return res.status(401).type('html').send(loginLayout({ error: 'Invalid email or password.', email }));
    }

    const { token, csrf } = createSession(user, req);
    res.cookie(config.cookieName, token, sessionCookieOptions());
    res.cookie('ra_admin_csrf', csrf, { ...sessionCookieOptions(), httpOnly: false });
    logActivity({ adminId: user.id, action: 'login:success', entity: 'auth', detail: email, ip });

    const next = String(req.body?.next || '');
    const target = next.startsWith('/admin') && !next.startsWith('//') && !next.includes('\\') ? next : '/admin';
    res.redirect(target);
});

function clearSession(req, res, { loggedout = true } = {}) {
    if (req.session) {
        logActivity({ adminId: req.session.admin_id, action: 'logout', entity: 'auth', ip: clientIp(req) });
        revokeSession(req.sessionToken);
    }
    res.clearCookie(config.cookieName, { path: '/' });
    res.clearCookie('ra_admin_csrf', { path: '/' });
    res.redirect(loggedout ? '/admin/login?loggedout=1' : '/admin/login');
}

// Logout is POST + CSRF only. A GET route here would let any third-party page
// sign the administrator out with <img src="/admin/logout">.
app.post('/admin/logout', (req, res) => {
    if (!req.session) return res.redirect('/admin/login');
    if (!safeEqual(req.body?._csrf, req.session.csrf_token)) {
        return res.status(403).type('html').send(errorPage(403, 'Invalid request token'));
    }
    clearSession(req, res);
});

/* ------------------------------------------------------------------ */
/* admin pages                                                         */
/* ------------------------------------------------------------------ */

const admin = express.Router();
admin.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
});
admin.use(requireAdmin);

admin.get('/', pages.dashboardPage);

admin.get('/profile', pages.profilePage);
admin.post('/profile', requireCsrf, pages.saveProfile);

admin.get('/hero', pages.heroPage);
admin.post('/hero', requireCsrf, pages.saveHero);

admin.get('/about', pages.aboutPage);
admin.post('/about', requireCsrf, pages.saveAbout);

admin.get('/cv', pages.cvPage);
admin.get('/media', pages.mediaPage);
admin.get('/contact', pages.contactPage);
admin.post('/contact/email', requireCsrf, pages.saveContactEmail);

admin.get('/settings', pages.settingsPage);
admin.post('/settings', requireCsrf, pages.saveSettings);

admin.get('/activity', pages.activityPage);

admin.get('/p/:entity', pages.entityListPage);
admin.get('/p/:entity/new', pages.entityFormPage);
admin.get('/p/:entity/:id', pages.entityFormPage);
admin.post('/p/:entity/save', requireCsrf, pages.saveEntity);
admin.post('/p/:entity/:id/status', requireCsrf, pages.setEntityStatus);
admin.post('/p/:entity/:id/delete', requireCsrf, pages.deleteEntity);

/* --------- uploads (multer runs before CSRF so the body is parsed) --- */

const cvUpload = makeUploader('cv');
const imageUpload = makeUploader('image');

function handleUpload(upload, kind) {
    const back = kind === 'cv' ? '/admin/cv' : '/admin/media';
    const sizeLimit = kind === 'cv' ? config.maxPdfBytes : config.maxImageBytes;
    const limitLabel = `${(sizeLimit / 1024 / 1024).toFixed(0)} MB`;

    return (req, res, next) => {
        upload.single('file')(req, res, (error) => {
            if (error) {
                const message = error.code === 'LIMIT_FILE_SIZE'
                    ? `That file is larger than the ${limitLabel} limit.`
                    : error.code === 'LIMIT_UNEXPECTED_FILE'
                        ? 'Unexpected file field. Use the file input on this page.'
                        : error.message || 'Upload failed.';
                return pages.redirectWithError(res, back, message);
            }
            if (!req.body || !safeEqual(req.body._csrf, req.session?.csrf_token)) {
                return res.status(403).type('html').send(errorPage(403, 'Invalid request token'));
            }
            if (!req.file) {
                return pages.redirectWithError(res, back, 'No file was uploaded.');
            }
            try {
                req.storedUpload = storeUpload(req.file, kind);
            } catch (storeError) {
                return pages.redirectWithError(res, back, storeError.message);
            }
            next();
        });
    };
}

admin.post('/cv/upload', handleUpload(cvUpload, 'cv'), (req, res) => {
    const stored = req.storedUpload;
    run('UPDATE cvs SET is_active = 0');
    run('INSERT INTO cvs (filename, original_name, path, size, is_active, uploaded_at) VALUES (?, ?, ?, ?, 1, ?)', [
        stored.name, req.file.originalname.slice(0, 200), stored.path, stored.size, nowIso(),
    ]);
    logActivity({ adminId: req.admin.id, action: 'cv:upload', entity: 'cvs', detail: req.file.originalname, ip: clientIp(req) });
    res.redirect('/admin/cv?ok=' + encodeURIComponent('CV uploaded and activated'));
});

admin.post('/cv/:id/activate', requireCsrf, (req, res) => {
    const id = Number(req.params.id);
    const row = one('SELECT * FROM cvs WHERE id = ?', [id]);
    if (!row) return res.redirect('/admin/cv?err=' + encodeURIComponent('CV not found'));
    run('UPDATE cvs SET is_active = 0');
    run('UPDATE cvs SET is_active = 1 WHERE id = ?', [id]);
    logActivity({ adminId: req.admin.id, action: 'cv:activate', entity: 'cvs', entityId: id, ip: clientIp(req) });
    res.redirect('/admin/cv?ok=' + encodeURIComponent('Active CV updated'));
});

admin.post('/cv/:id/delete', requireCsrf, (req, res) => {
    const id = Number(req.params.id);
    const row = one('SELECT * FROM cvs WHERE id = ?', [id]);
    if (!row) return res.redirect('/admin/cv?err=' + encodeURIComponent('CV not found'));
    run('DELETE FROM cvs WHERE id = ?', [id]);
    removeMediaFile(row.path);
    run('DELETE FROM media WHERE path = ?', [row.path]);
    const remaining = one('SELECT * FROM cvs ORDER BY id DESC LIMIT 1');
    if (remaining) run('UPDATE cvs SET is_active = 1 WHERE id = ?', [remaining.id]);
    logActivity({ adminId: req.admin.id, action: 'cv:delete', entity: 'cvs', entityId: id, detail: row.original_name, ip: clientIp(req) });
    res.redirect('/admin/cv?ok=' + encodeURIComponent('CV deleted'));
});

admin.post('/media/upload', handleUpload(imageUpload, 'image'), (req, res) => {
    logActivity({ adminId: req.admin.id, action: 'media:upload', entity: 'media', entityId: req.storedUpload.id, detail: req.file.originalname, ip: clientIp(req) });
    res.redirect('/admin/media?ok=' + encodeURIComponent('Image uploaded'));
});

admin.post('/media/:id/delete', requireCsrf, (req, res) => {
    const id = Number(req.params.id);
    const row = one('SELECT * FROM media WHERE id = ?', [id]);
    if (!row) return res.redirect('/admin/media?err=' + encodeURIComponent('File not found'));
    if (row.kind === 'cv') {
        run('DELETE FROM cvs WHERE path = ?', [row.path]);
    }
    run('DELETE FROM media WHERE id = ?', [id]);
    removeMediaFile(row.path);
    logActivity({ adminId: req.admin.id, action: 'media:delete', entity: 'media', entityId: id, detail: row.original_name, ip: clientIp(req) });
    res.redirect('/admin/media?ok=' + encodeURIComponent('File deleted'));
});

admin.post('/password', requireCsrf, async (req, res) => {
    const current = String(req.body.current || '');
    const next = String(req.body.next || '');
    const confirm = String(req.body.confirm || '');
    const user = one('SELECT * FROM admin_users WHERE id = ?', [req.admin.id]);

    if (!user || !(await verifyPassword(current, user.password_hash))) {
        return res.redirect('/admin/settings?err=' + encodeURIComponent('Current password is incorrect'));
    }
    if (next.length < 10) {
        return res.redirect('/admin/settings?err=' + encodeURIComponent('New password must be at least 10 characters'));
    }
    if (next !== confirm) {
        return res.redirect('/admin/settings?err=' + encodeURIComponent('New passwords do not match'));
    }

    const hash = await hashPassword(next);
    run('UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?', [hash, nowIso(), user.id]);
    revokeAllSessions(user.id, req.sessionToken);
    logActivity({ adminId: user.id, action: 'password:change', entity: 'auth', ip: clientIp(req) });
    res.redirect('/admin/settings?ok=' + encodeURIComponent('Password updated — other sessions revoked'));
});

app.use('/admin', admin);

/* ------------------------------------------------------------------ */
/* small JSON API (media picker + stats)                               */
/* ------------------------------------------------------------------ */

app.get('/api/admin/media', requireAdmin, (req, res) => {
    const kind = String(req.query.kind || 'image');
    const rows = all('SELECT id, filename, original_name, path, mime, kind, size FROM media WHERE kind = ? ORDER BY id DESC LIMIT 60', [kind]);
    res.json({ items: rows.map((r) => ({ ...r, url: `/uploads/${r.path}` })) });
});

app.get('/api/admin/stats', requireAdmin, (req, res) => {
    const table = (t) => Number(one(`SELECT COUNT(*) AS c FROM ${t}`)?.c || 0);
    res.json({
        projects: table('projects'),
        certifications: table('certifications'),
        ctf: table('ctf'),
        vulnerabilities: table('vulnerabilities'),
        bugBounty: table('bug_bounty'),
        hallOfFame: table('hall_of_fame'),
        cvFiles: table('cvs'),
        media: table('media'),
    });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

/* ------------------------------------------------------------------ */
/* 404 / errors                                                        */
/* ------------------------------------------------------------------ */

app.use((req, res) => {
    if (req.session && req.path && !req.path.startsWith('/admin')) {
        return res.status(404).type('html').send(errorPage(404, 'Page not found'));
    }
    res.status(404).type('html').send(errorPage(404, 'Page not found'));
});

app.use((error, req, res, _next) => {
    console.error('[error]', error?.stack || error?.message || error);
    if (res.headersSent) return;
    const status = Number(error?.status) || 500;
    if (req.path.startsWith('/api/')) return res.status(status).json({ error: 'Server error' });
    res.status(status).type('html').send(errorPage(status, status === 500 ? 'Something went wrong' : 'Request rejected'));
});

/* ------------------------------------------------------------------ */

const server = app.listen(config.port, () => {
    console.log(`Portfolio CMS listening on http://localhost:${config.port}`);
    console.log(`Public site:  http://localhost:${config.port}/`);
    console.log(`Admin panel:  http://localhost:${config.port}/admin`);
});

process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));

export default app;
