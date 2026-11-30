import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '..');

// Minimal .env loader (no dependency). Existing process env always wins.
export function loadEnv() {
    const file = path.join(root, '.env');
    if (!fs.existsSync(file)) return;
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq < 0) continue;
        const key = trimmed.slice(0, eq).trim();
        let value = trimmed.slice(eq + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        if (!(key in process.env)) process.env[key] = value;
    }
}

loadEnv();

export const config = {
    root,
    port: Number(process.env.PORT || 4173),
    host: process.env.HOST || '127.0.0.1',
    isProduction: process.env.NODE_ENV === 'production',
    siteOrigin: (process.env.SITE_ORIGIN || 'http://localhost:4173').replace(/\/$/, ''),
    dataDir: path.resolve(root, process.env.DATA_DIR || 'data'),
    uploadDir: path.resolve(root, process.env.UPLOAD_DIR || 'uploads'),
    maxImageBytes: Number(process.env.MAX_IMAGE_BYTES || 5 * 1024 * 1024),
    maxPdfBytes: Number(process.env.MAX_PDF_BYTES || 15 * 1024 * 1024),
    sessionHours: 8,
    cookieName: 'ra_admin_session',
};

for (const dir of [config.dataDir, config.uploadDir, path.join(config.uploadDir, 'images'), path.join(config.uploadDir, 'cv')]) {
    fs.mkdirSync(dir, { recursive: true });
}

export const paths = {
    db: path.join(config.dataDir, 'portfolio.db'),
    static: root,
    uploads: config.uploadDir,
};

export function nowIso() {
    return new Date().toISOString();
}

export function randomToken(bytes = 32) {
    return crypto.randomBytes(bytes).toString('base64url');
}
