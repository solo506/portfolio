import fs from 'node:fs';
import path from 'node:path';
import { config, paths } from './config.js';
import { one } from './db.js';
import { escapeHtml as e } from './security.js';

const TEMPLATE = path.join(paths.static, 'cv.html');
let cached = null;

function template() {
    if (!cached) cached = fs.readFileSync(TEMPLATE, 'utf8');
    return cached;
}

/** Preferred href for the downloadable CV: the active upload, else the bundled PDF. */
export function cvHref(cv) {
    return cv ? `/uploads/${cv.path}` : '/Rony-Ahmed-CV.pdf';
}

/**
 * Render the online CV.
 *
 * The CV is a hand-authored, print-tuned document (cv.html) rather than a
 * template built from database rows: its wording is curated editorial copy,
 * not a projection of the portfolio lists. Only the download link and the
 * preview state are data-driven, so replacing the PDF in the admin applies
 * everywhere without touching the CV's verified prose.
 */
export function renderCv({ preview = false } = {}) {
    const cv = one('SELECT * FROM cvs WHERE is_active = 1 ORDER BY id DESC LIMIT 1');
    let html = template();

    // Absolute asset paths so the page also works when mounted under a prefix.
    html = html
        .replace('<link rel="stylesheet" href="assets/cv.css">', '<link rel="stylesheet" href="/assets/cv.css">')
        .replace('href="favicon.ico"', 'href="/favicon.ico"')
        .replace('href="favicon-32x32.png"', 'href="/favicon-32x32.png"')
        .replace('href="apple-touch-icon.png"', 'href="/apple-touch-icon.png"')
        .replace('href="index.html"', 'href="/"');

    // Point every download control at the currently active CV.
    html = html.replace(/(<a class="toolbar-download" href=")[^"]*(")/, `$1${e(cvHref(cv))}$2`);

    // Canonical + robots follow the deployment origin.
    html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${e(config.siteOrigin)}/cv.html$2`);

    if (preview) {
        html = html
            .replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, nofollow">')
            .replace(
                '<body>',
                '<body><div style="padding:9px 16px;background:#ffd479;color:#241a00;font-family:monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase">Preview — the CV is always public, but this view is marked noindex</div>',
            );
    }

    return html;
}
