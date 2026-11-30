#!/usr/bin/env node
/**
 * Export a fully static copy of the public site into `dist/`.
 *
 * The site renders from SQLite at request time, which needs a Node host. This
 * script snapshots the current published content into plain HTML so it can be
 * served by any static host (Vercel, Netlify, GitHub Pages, S3).
 *
 * Usage:
 *   npm run build          # writes dist/
 *   npm run start          # the live, editable version (recommended)
 *
 * The admin CMS is deliberately NOT exported: it requires a Node runtime,
 * a database, and writable storage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { config, paths } from '../lib/config.js';
import { getDb, one, all } from '../lib/db.js';
import { loadPublicData, renderPortfolio } from '../lib/render.js';
import { renderCv } from '../lib/cv-render.js';

getDb();

const dist = path.join(config.root, 'dist');
const copied = [];
const written = [];

function reset() {
    fs.rmSync(dist, { recursive: true, force: true });
    fs.mkdirSync(dist, { recursive: true });
}

function copyFile(from, to) {
    const target = path.join(dist, to);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(from, target);
    copied.push(to);
}

function writeFile(relative, contents) {
    const target = path.join(dist, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
    written.push(relative);
}

function copyDir(from, to) {
    if (!fs.existsSync(from)) return;
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
        const source = path.join(from, entry.name);
        const rel = path.posix.join(to, entry.name);
        if (entry.isDirectory()) copyDir(source, rel);
        else copyFile(source, rel);
    }
}

/* ---------------- build ---------------- */

reset();

// Public pages, rendered exactly as the server would render them.
writeFile('index.html', renderPortfolio(loadPublicData({ preview: false })));
writeFile('cv.html', renderCv({ preview: false }));

// Static assets the pages reference.
for (const file of [
    'style.css', 'script.js', 'favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png',
    'icon-192.png', 'icon-512.png', 'og-image.jpg', 'site.webmanifest', 'robots.txt',
    'sitemap.xml', 'Rony-Ahmed-CV.pdf',
]) {
    const full = path.join(paths.static, file);
    if (fs.existsSync(full)) copyFile(full, file);
}

copyDir(path.join(paths.static, 'assets'), 'assets');

// Uploaded media referenced by the published content.
const activeCv = one('SELECT * FROM cvs WHERE is_active = 1 ORDER BY id DESC LIMIT 1');
if (activeCv) {
    const full = path.join(config.uploadDir, activeCv.path);
    if (fs.existsSync(full)) copyFile(full, path.posix.join('uploads', activeCv.path));
    else console.warn(`[build] active CV file missing: ${activeCv.path} — links fall back to the bundled PDF`);
}

// Every other uploaded image the published content may reference.
for (const row of all("SELECT path FROM media WHERE kind = 'image'")) {
    const full = path.join(config.uploadDir, row.path);
    if (fs.existsSync(full)) copyFile(full, path.posix.join('uploads', row.path));
}

// Rewrite absolute media URLs to relative ones so the export is portable.
for (const page of written) {
    const full = path.join(dist, page);
    let html = fs.readFileSync(full, 'utf8');
    html = html.replaceAll('href="/uploads/', 'href="uploads/').replaceAll('src="/uploads/', 'src="uploads/');
    html = html.replaceAll('href="/assets/', 'href="assets/').replaceAll('src="/assets/', 'src="assets/');
    html = html.replaceAll('href="/cv.html"', 'href="cv.html"');
    fs.writeFileSync(full, html);
}

/* ---------------- report ---------------- */

const bytes = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, entry) => {
        const full = path.join(dir, entry.name);
        return sum + (entry.isDirectory() ? bytes(full) : fs.statSync(full).size);
    }, 0);

console.log(`\nStatic export written to ${dist}`);
console.log(`  pages:  ${written.join(', ')}`);
console.log(`  assets: ${copied.length} files`);
console.log(`  total:  ${(bytes(dist) / 1024 / 1024).toFixed(2)} MB\n`);
console.log('Serve it with any static host, or run `npm start` for the editable CMS.\n');
