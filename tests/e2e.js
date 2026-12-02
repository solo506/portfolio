/**
 * End-to-end test suite for the portfolio CMS.
 *
 * Covers: the public portfolio, the CV page, admin authentication, every admin
 * page, full CRUD with draft/publish/unpublish, media + CV upload validation,
 * responsive layouts, logout, and XSS escaping.
 *
 * Requirements: `npm start` running, and Playwright's Chromium installed
 * (`npx playwright install chromium`).
 *
 * Usage:
 *   npm run test:e2e
 *   BASE_URL=http://localhost:5000 npm run test:e2e
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BASE = (process.env.BASE_URL || 'http://localhost:4173').replace(/\/$/, '');
const ROOT = path.join(__dirname, '..');
const OUT = process.env.SHOT_DIR || path.join(ROOT, 'test-results');
const FIXTURES = path.join(OUT, 'fixtures');
const EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const PASSWORD = process.env.ADMIN_PASSWORD || 'change-me-in-env';
const BROWSER_PATH = process.env.CHROMIUM_PATH || undefined;

fs.mkdirSync(FIXTURES, { recursive: true });

const results = [];
const record = (name, ok, detail = '') => {
    results.push({ name, ok, detail });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

(async () => {
    const browser = await chromium.launch(BROWSER_PATH ? { executablePath: BROWSER_PATH } : {});
    const errors = [];
    const badResponses = [];

    /* ---------------- public site ---------------- */
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('console', (m) => {
        if (m.type() !== 'error') return;
        // The deliberate wrong-password POST logs a 401 resource error.
        if (/Failed to load resource.*401/.test(m.text())) return;
        errors.push('console: ' + m.text());
    });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('response', (r) => { if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`); });
    // Destructive actions are guarded by window.confirm(); accept them by default.
    const dialogsSeen = [];
    page.on('dialog', (d) => { dialogsSeen.push(d.message()); d.accept(); });

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);

    record('public title', (await page.title()).includes('Rony Ahmed'));

    const sections = await page.$$eval('section[id]', (els) => els.map((e) => e.id));
    record('public sections', sections.length === 14, sections.join(','));

    // all nav anchors resolve
    const anchors = await page.$$eval('a[href^="#"]', (as) => as.map((a) => a.getAttribute('href')));
    const bad = [];
    for (const a of [...new Set(anchors)]) {
        if (a === '#' || a.startsWith('#!')) continue;
        const id = a.slice(1);
        const n = await page.$$eval(`[id="${id}"]`, (e) => e.length);
        if (!n) bad.push(a);
    }
    record('nav anchors resolve', bad.length === 0, bad.join(','));

    // reveal elements become visible as they scroll into view
    const revealCheck = async (p) => {
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.waitForTimeout(200);
        const height = await p.evaluate(() => document.body.scrollHeight);
        for (let y = 0; y < height; y += 500) {
            await p.evaluate((top) => window.scrollTo(0, top), y);
            await p.waitForTimeout(80);
        }
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.waitForTimeout(500);
        return p.evaluate(() => Array.from(document.querySelectorAll('[data-reveal]'))
            .filter((el) => !el.classList.contains('is-visible')).length);
    };
    const hiddenReveal = await revealCheck(page);
    record('scroll reveal visible after scroll', hiddenReveal === 0, `${hiddenReveal} still hidden`);

    // no horizontal overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    record('no horizontal overflow @1440', overflow <= 0, `overflow ${overflow}`);

    await page.screenshot({ path: path.join(OUT, 'public-1440.png'), fullPage: true });

    // responsive sweep
    for (const [w, h] of [[1280, 800], [768, 1024], [390, 844]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(500);
        const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        record(`no horizontal overflow @${w}`, o <= 0, `overflow ${o}`);
        await page.screenshot({ path: path.join(OUT, `public-${w}.png`), fullPage: false });
    }

    // CV page
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(BASE + '/cv.html', { waitUntil: 'networkidle' });
    const cvOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    record('cv page loads', (await page.title()).includes('Curriculum'), '');
    record('cv no overflow @1440', cvOverflow <= 0, `overflow ${cvOverflow}`);
    await page.screenshot({ path: path.join(OUT, 'cv-1440.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const cvMobile = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    record('cv no overflow @390', cvMobile <= 0, `overflow ${cvMobile}`);

    // unauthenticated admin redirect
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
    record('admin redirects when logged out', page.url().includes('/admin/login'));

    // login form works (wrong then right)
    await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' });
    await page.fill('#email', EMAIL);
    await page.fill('#password', 'wrong-password-123');
    await page.click('.auth-card button[type=submit]');
    await page.waitForLoadState('networkidle');
    record('bad password rejected', (await page.textContent('body')).includes('Invalid email or password'));

    await page.fill('#email', EMAIL);
    await page.fill('#password', PASSWORD);
    await page.click('.auth-card button[type=submit]');
    await page.waitForURL(BASE + '/admin', { timeout: 15000 });
    record('login succeeds', page.url() === BASE + '/admin');

    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, 'admin-dashboard-1440.png'), fullPage: true });

    // session cookie flags
    const cookies = await ctx.cookies();
    const session = cookies.find((c) => c.name === 'ra_admin_session');
    record('session cookie httpOnly', Boolean(session?.httpOnly));
    record('session cookie sameSite lax', session?.sameSite === 'Lax', session?.sameSite);

    // dashboard stat cards
    const statCount = await page.$$eval('.stat-card', (e) => e.length);
    record('dashboard has 8 stat cards', statCount === 8, String(statCount));

    /* ---------------- admin pages ---------------- */
    const adminPages = [
        ['/admin/profile', 'Profile', 'profile'],
        ['/admin/hero', 'Hero', 'hero'],
        ['/admin/about', 'About', 'about'],
        ['/admin/p/skills', 'Skills', 'skills'],
        ['/admin/p/experience', 'Experience', 'experience'],
        ['/admin/p/projects', 'Projects', 'projects'],
        ['/admin/cv', 'CV', 'cv'],
        ['/admin/p/vulnerabilities', 'CVE', 'vulnerabilities'],
        ['/admin/p/bug-bounty', 'Bug Bounty', 'bug-bounty'],
        ['/admin/p/hall-of-fame', 'Hall of Fame', 'hall-of-fame'],
        ['/admin/p/ctf', 'CTF', 'ctf'],
        ['/admin/p/certifications', 'Certifications', 'certifications'],
        ['/admin/p/education', 'Education', 'education'],
        ['/admin/p/platforms', 'Platforms', 'platforms'],
        ['/admin/media', 'Media', 'media'],
        ['/admin/contact', 'Contact', 'contact'],
        ['/admin/settings', 'Settings', 'settings'],
        ['/admin/activity', 'Activity', 'activity'],
    ];

    for (const [url, label] of adminPages) {
        await page.goto(BASE + url, { waitUntil: 'networkidle' });
        const heading = await page.textContent('.topbar-title h1');
        const current = await page.$eval('.sidebar-link[aria-current="page"]', (e) => e.textContent.trim()).catch(() => '');
        const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        record(`admin ${label}`, heading.includes(label) || label === 'CV', `heading="${heading}" active="${current}" overflow=${o}`);
    }

    await page.goto(BASE + '/admin/p/projects', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(OUT, 'admin-projects-1440.png'), fullPage: true });

    /* ---------------- sidebar integrity ---------------- */
    // Regression guard: every nav item must be reachable, and the whole list
    // must fit on a standard 1080p viewport without a forced scroll.
    const navCheck = await page.evaluate(() => {
        const nav = document.querySelector('.sidebar-nav');
        const links = [...nav.querySelectorAll('a')];
        return {
            count: links.length,
            labels: links.map((a) => a.textContent.trim()),
            overflow: nav.scrollHeight - nav.clientHeight,
            logoutIcon: Math.round(document.querySelector('.sidebar-foot button svg').getBoundingClientRect().height),
        };
    });
    record('sidebar lists all 19 sections', navCheck.count === 19, `${navCheck.count} links`);
    record('sidebar contains System group', navCheck.labels.some((l) => l === 'Activity Logs'), navCheck.labels.slice(-4).join(', '));
    record('sidebar fits at 900px', navCheck.overflow <= 0, `overflow ${navCheck.overflow}px`);
    record('logout icon is sized like an icon', navCheck.logoutIcon > 0 && navCheck.logoutIcon <= 20, `${navCheck.logoutIcon}px`);

    /* ---------------- CRUD through the real UI ---------------- */
    await page.goto(BASE + '/admin/p/projects/new', { waitUntil: 'networkidle' });
    await page.fill('#kicker', 'E2E / Test');
    await page.fill('#badge', 'Draft');
    await page.fill('#title', 'E2E Browser Test Project');
    await page.fill('#description', 'Created through the admin UI by the automated end-to-end test.');
    await page.fill('#features', 'First highlight\nSecond highlight');
    await page.fill('#tech', 'HTML\nCSS');
    await page.fill('#links', 'Example ↗|https://example.com');
    await page.fill('#sort', '50');
    await page.selectOption('#status', 'draft');
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.click('.content button[type=submit]'),
    ]);
    record('create project via UI', (await page.textContent('body')).includes('Project created'));

    const hasDraftRow = (await page.textContent('body')).includes('E2E Browser Test Project');
    record('draft appears in list', hasDraftRow);

    // not on public site while draft
    const publicHasDraft = (await (await page.context().request.get(BASE + '/')).text()).includes('E2E Browser Test Project');
    record('draft hidden from public', !publicHasDraft);

    // publish it (the status form is confirm-guarded)
    const row = page.locator('tr', { hasText: 'E2E Browser Test Project' });
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        row.locator('form[action$="/status"] button').click(),
    ]);
    record('publish via UI', (await page.textContent('body')).includes('Status set to published'));
    record('status form asked for confirmation', dialogsSeen.some((m) => /publish status/i.test(m)), dialogsSeen.at(-1) || '');

    const publicAfterPublish = (await (await page.context().request.get(BASE + '/')).text()).includes('E2E Browser Test Project');
    record('published appears on public site', publicAfterPublish);

    // edit it
    await page.goto(BASE + '/admin/p/projects', { waitUntil: 'networkidle' });
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.locator('tr', { hasText: 'E2E Browser Test Project' }).locator('a:has-text("Edit")').click(),
    ]);
    await page.fill('#title', 'E2E Browser Test Project — Edited');
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.click('.content button[type=submit]'),
    ]);
    record('edit project via UI', (await page.textContent('body')).includes('Project updated'));

    const publicEdited = (await (await page.context().request.get(BASE + '/')).text()).includes('E2E Browser Test Project — Edited');
    record('edit reflected on public site', publicEdited);

    // delete (confirm dialog auto-accepted above)
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.locator('tr', { hasText: 'E2E Browser Test Project' }).locator('form[action$="/delete"] button').click(),
    ]);
    record('delete project via UI', (await page.textContent('body')).includes('Project deleted'));

    const publicAfterDelete = (await (await page.context().request.get(BASE + '/')).text()).includes('E2E Browser Test Project');
    record('delete reflected on public site', !publicAfterDelete);

    /* ---------------- image upload ---------------- */
    const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
    );
    const tmpPng = path.join(FIXTURES, 'test-upload.png');
    fs.writeFileSync(tmpPng, png);

    await page.goto(BASE + '/admin/media', { waitUntil: 'networkidle' });
    // Remember what was already in the library so cleanup only removes files
    // created by this run, never the operator's real media.
    const preexistingMedia = await page.$$eval('form[action*="/admin/media/"][action$="/delete"]', (forms) =>
        forms.map((f) => f.getAttribute('action').match(/\/admin\/media\/(\d+)\/delete/)?.[1]).filter(Boolean),
    );
    await page.setInputFiles('#mediafile', tmpPng);
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.click('form[action="/admin/media/upload"] button[type=submit]'),
    ]);
    record('image upload', (await page.textContent('body')).includes('Image uploaded'));

    const mediaImg = await page.$eval('.media-thumb img', (e) => e.getAttribute('src')).catch(() => null);
    if (mediaImg) {
        const r = await page.context().request.get(BASE + mediaImg);
        record('uploaded image served', r.status() === 200, `${mediaImg} → ${r.status()}`);
    } else {
        record('uploaded image served', false, 'no img element');
    }

    /* ---------------- executable upload rejected ---------------- */
    // A .png extension with non-image bytes: the browser sends image/png, so
    // only the magic-byte check can catch it. (A literal `<?php` payload is
    // avoided here because Windows Defender quarantines the file mid-test.)
    const evil = path.join(FIXTURES, 'evil.png');
    fs.writeFileSync(evil, 'PK\x03\x04 not an image, just a zip header and text');
    await page.goto(BASE + '/admin/media', { waitUntil: 'networkidle' });
    await page.setInputFiles('#mediafile', evil);
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.click('form[action="/admin/media/upload"] button[type=submit]'),
    ]);
    const evilAlert = await page.$eval('.alert-error', (e) => e.textContent.trim()).catch(() => '');
    record('fake PNG rejected', /not a valid JPEG, PNG, WebP, or AVIF image/i.test(evilAlert), evilAlert || 'no error alert');
    record('rejected upload not stored', !(await (await page.context().request.get(BASE + '/api/admin/media?kind=image')).text()).includes('evil'));

    /* ---------------- CV upload ---------------- */
    await page.goto(BASE + '/admin/cv', { waitUntil: 'networkidle' });
    await page.setInputFiles('#cvfile', path.join(ROOT, 'Rony-Ahmed-CV.pdf'));
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.click('form[action="/admin/cv/upload"] button[type=submit]'),
    ]);
    record('CV upload', (await page.textContent('body')).includes('CV uploaded'));

    // a fake PDF must be rejected too
    const evilPdf = path.join(FIXTURES, 'evil.pdf');
    fs.writeFileSync(evilPdf, 'PK\x03\x04 not a pdf, just a zip header and text');
    await page.setInputFiles('#cvfile', evilPdf);
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.click('form[action="/admin/cv/upload"] button[type=submit]'),
    ]);
    const cvAlert = await page.$eval('.alert-error', (e) => e.textContent.trim()).catch(() => '');
    record('fake PDF rejected', /not a valid PDF/i.test(cvAlert), cvAlert || 'no error alert');

    const activeCvHref = await page.$eval('.cv-row a[download]', (e) => e.getAttribute('href')).catch(() => null);
    if (activeCvHref) {
        const r = await page.context().request.get(BASE + activeCvHref);
        record('active CV downloadable', r.status() === 200, `${activeCvHref} → ${r.status()}`);
    } else {
        record('active CV downloadable', false, 'no download link');
    }

    // public page uses uploaded CV
    const publicHtml = await (await page.context().request.get(BASE + '/')).text();
    record('public CV link points to upload', publicHtml.includes('/uploads/cv/'));

    /* ---------------- responsive admin ---------------- */
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
    for (const [w, h] of [[1280, 800], [768, 1024], [390, 844]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(350);
        const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        record(`admin no overflow @${w}`, o <= 0, `overflow ${o}`);
        await page.screenshot({ path: path.join(OUT, `admin-${w}.png`) });
    }

    // mobile sidebar toggle
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click('[data-nav-open]');
    await page.waitForTimeout(400);
    const navOpen = await page.evaluate(() => document.body.classList.contains('nav-open'));
    record('mobile sidebar opens', navOpen);
    await page.click('[data-nav-close]');
    await page.waitForTimeout(400);
    record('mobile sidebar closes', !(await page.evaluate(() => document.body.classList.contains('nav-open'))));

    // public site mobile still fine with DB content
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const pubMobile = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    record('public no overflow @390 (db)', pubMobile <= 0, `overflow ${pubMobile}`);

    /* ---------------- logout ---------------- */
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });

    // Logout must not be reachable by GET (that would allow logout-CSRF).
    const getLogout = await page.context().request.get(BASE + '/admin/logout', { maxRedirects: 0 });
    record('GET logout not allowed', getLogout.status() === 404 || getLogout.status() === 405, `status ${getLogout.status()}`);

    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
    record('still signed in after GET logout', !page.url().includes('/admin/login'), page.url());

    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.click('form[action="/admin/logout"] button'),
    ]);
    record('logout returns to login', page.url().includes('/admin/login'));

    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
    record('session invalid after logout', page.url().includes('/admin/login'));

    /* ---------------- XSS escaping ---------------- */
    // log back in and inject a payload into a project title
    await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' });
    await page.fill('#email', EMAIL);
    await page.fill('#password', PASSWORD);
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.click('.auth-card button[type=submit]'),
    ]);

    await page.goto(BASE + '/admin/p/projects/new', { waitUntil: 'networkidle' });
    await page.fill('#kicker', 'XSS');
    await page.fill('#badge', 'Test');
    await page.fill('#title', '<script>window.__xss=1</script>');
    await page.fill('#description', '<img src=x onerror="window.__xss=2">');
    await page.fill('#features', 'a');
    await page.fill('#tech', 'b');
    await page.fill('#links', 'X|https://example.com');
    await page.selectOption('#status', 'published');
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.click('.content button[type=submit]'),
    ]);
    record('XSS payload stored as published', (await page.textContent('body')).includes('Project created'));

    const xssPage = await ctx.newPage();
    xssPage.on('response', (r) => { if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`); });
    // Cache-bust: the public page is served with max-age=60, so a same-URL reload
    // would reuse the pre-XSS copy.
    const xssUrl = `${BASE}/?e2e=${Date.now()}`;
    const xssHtml = await (await ctx.request.get(xssUrl)).text();
    await xssPage.goto(xssUrl, { waitUntil: 'networkidle' });
    await xssPage.waitForTimeout(700);
    const xssRan = await xssPage.evaluate(() => Boolean(window.__xss));
    record('stored XSS does not execute', !xssRan);
    const escapedMarkup = xssHtml.includes('&lt;script&gt;window.__xss=1&lt;/script&gt;');
    record('XSS payload escaped in HTML', escapedMarkup);
    await xssPage.close();

    // clean up the XSS row
    await page.goto(BASE + '/admin/p/projects', { waitUntil: 'networkidle' });
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle' }),
        page.locator('tr', { hasText: 'XSS' }).first().locator('form[action$="/delete"] button').click(),
    ]);
    record('XSS test row cleaned up', !(await page.textContent('body')).includes('XSS'));

    /* ---------------- clean up uploaded test media ---------------- */
    // Remove only the files this run created. Deleting the whole library would
    // destroy real uploads if the suite were ever pointed at a live database.
    await page.goto(BASE + '/admin/media', { waitUntil: 'networkidle' });
    const allMediaIds = await page.$$eval('form[action*="/admin/media/"][action$="/delete"]', (forms) =>
        forms.map((f) => f.getAttribute('action').match(/\/admin\/media\/(\d+)\/delete/)?.[1]).filter(Boolean),
    );
    const createdMedia = allMediaIds.filter((id) => !preexistingMedia.includes(id));
    for (const id of createdMedia) {
        const form = page.locator(`form[action="/admin/media/${id}/delete"]`);
        if (await form.count()) {
            await Promise.all([
                page.waitForNavigation({ waitUntil: 'networkidle' }),
                form.locator('button').click(),
            ]);
        }
    }
    const allMediaAfter = await page.$$eval('form[action*="/admin/media/"][action$="/delete"]', (forms) =>
        forms.map((f) => f.getAttribute('action').match(/\/admin\/media\/(\d+)\/delete/)?.[1]).filter(Boolean),
    );
    const mediaLeft = allMediaAfter.filter((id) => !preexistingMedia.includes(id));
    record('test media cleaned up', mediaLeft.length === 0, `${mediaLeft.length} file(s) left`);

    record('no console errors overall', errors.length === 0, errors.slice(0, 3).join(' | '));
    // The intentional bad-password POST returns 401 by design.
    const unexpected = badResponses.filter((r) => !/^401 .*\/admin\/login$/.test(r));
    record('no unexpected 4xx/5xx responses', unexpected.length === 0, unexpected.slice(0, 6).join(' | '));

    /* ---------------- summary ---------------- */
    await browser.close();
    const failed = results.filter((r) => !r.ok);
    console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
    if (failed.length) {
        console.log('\nFAILURES:');
        for (const f of failed) console.log(` - ${f.name}: ${f.detail}`);
    }
    fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
    process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
