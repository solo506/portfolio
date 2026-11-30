# Rony Ahmed — Portfolio & CMS

A single-page cybersecurity portfolio with a self-hosted admin CMS.

The public site is server-rendered from a local SQLite database, so anything you
edit in the admin panel appears on the live site immediately. The design is the
original dark-emerald portfolio — the CMS does not change a single pixel of it.

- **Public site** — `/` (portfolio) and `/cv.html` (print-ready CV)
- **Admin panel** — `/admin`

---

## Quick start

Requirements: **Node.js 22.13 or newer** (24 LTS recommended). No database
server, no Docker, no cloud account. Everything lives in two local directories:
`data/` (SQLite) and `uploads/` (media).

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Open `.env` and set a real administrator account:

```ini
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=a-long-random-password-at-least-10-chars
ADMIN_NAME=Your Name
```

Create the account and start the site:

```bash
npm run admin:create
npm start
```

Then visit:

| URL | What it is |
|---|---|
| http://localhost:4173/ | Public portfolio |
| http://localhost:4173/cv.html | Online CV |
| http://localhost:4173/admin | Admin dashboard |

The first launch creates `data/portfolio.db` and seeds it with the current
portfolio content, so the site looks exactly as it did before the CMS existed.

> **`npm run admin:create` is safe to run twice.** It updates the password for
> an existing account and revokes every open session.

---

## The admin panel

Sign in at `/admin/login`. Sessions last 8 hours and are stored server-side;
the cookie holds only an opaque token.

### Sidebar

| Section | Manage |
|---|---|
| **Dashboard** | Counts, content status, recent activity, quick actions |
| **Profile** | Name, headline, location, summary, avatar |
| **Hero** | Hero heading, rotating roles, tagline, call-to-action buttons |
| **About** | Intro copy and the statistics strip |
| **Skills** | Skill groups and their items |
| **Experience** | Roles, dates, descriptions, tags, links |
| **Projects** | Cards with highlights, tech stack, images, links |
| **CV / Resume** | Upload, preview, activate, delete PDFs |
| **CVE & Research** | Vulnerability records (CVE IDs, CVSS, severity, links) |
| **Bug Bounty** | Program entries and disclosures |
| **Hall of Fame** | Recognition entries |
| **CTF** | Competitions, placements, points |
| **Certifications** | Certification cards and credential links |
| **Education** | Degrees and institutions |
| **Platforms** | External profile cards (TryHackMe, Hack The Box, …) |
| **Media Library** | Every uploaded image, with delete |
| **Contact & Social** | Contact copy and social links |
| **Settings** | SEO metadata, section headings, site visibility, passwords |
| **Activity Logs** | Audit trail of every change |

### Draft, published, unpublished

Every content item — projects, CVEs, skills, experience, certifications, CTF
entries, platforms, social links — carries a status:

| Status | Admin list | Public site |
|---|---|---|
| `draft` | visible | hidden |
| `published` | visible | **visible** |
| `unpublished` | visible | hidden |

Change it from the status dropdown in the edit form, or the one-click toggle in
the list row. Both ask for confirmation.

**Preview before publishing.** While signed in, append `?preview=1` to any page
(`http://localhost:4173/?preview=1`) to see the site with drafts included. The
preview is marked `noindex, nofollow` and never cached, so it can't be indexed
or served to visitors. Every admin page links to it.

### The CV

`/cv.html` is a fixed, hand-tuned A4 document. Its wording is curated prose that
isn't derived from the portfolio lists, so it is served as-is; only the
**Download PDF** link is data-driven.

- Upload a PDF in **CV / Resume** → it is activated automatically and replaces
  every "Download CV" link on the site.
- Older uploads stay in the CV history so you can switch back with **Activate**.
- With no upload, the bundled `Rony-Ahmed-CV.pdf` is used.
- To change the CV's *wording*, edit `cv.html` directly.

### Media

Uploads are validated by **file signature**, not by extension or the browser's
`Content-Type`. A `.png` that is actually a PHP script is rejected. Only JPEG,
PNG, WebP and AVIF images (≤ 5 MB) and PDFs (≤ 15 MB) are accepted, and every
stored file gets a random name in `uploads/`, which is served with
`Content-Disposition: inline` and a `default-src 'none'` CSP.

Limits are configurable via `MAX_IMAGE_BYTES` / `MAX_PDF_BYTES` in `.env`.

---

## Deployment

Two supported paths. They are not interchangeable — pick one.

### Option A — Node host (recommended, fully editable)

Works on Railway, Render, Fly.io, a VPS, or any host that runs Node.

1. Set the environment:
   ```ini
   NODE_ENV=production
   SITE_ORIGIN=https://yourdomain.com
   ADMIN_EMAIL=you@example.com
   ADMIN_PASSWORD=a-long-random-password
   ```
2. `npm ci && npm run admin:create && npm start`
3. Point the host's health check at `/` and mount persistent storage at
   `data/` and `uploads/` — otherwise the database and media reset on deploy.

`NODE_ENV=production` switches on `Secure` cookies and HSTS, so the site must be
served over HTTPS.

### Option B — Vercel (static export, read-only)

Vercel's static hosting can't run Express or write SQLite. `npm run build`
snapshots the current published content into plain HTML:

```bash
npm run build      # writes dist/
```

`vercel.json` already points at `buildCommand: npm run build` and
`outputDirectory: dist`. Push the repository and Vercel will build it.

The deploy is a **snapshot**: content is frozen at build time and the admin panel
is not included, because it needs a database and writable disk. To update the
live site you re-run the build (or redeploy). If you want the CMS on Vercel,
follow Option A instead.

The export rewrites absolute `/uploads/` and `/assets/` paths to relative ones,
so `dist/` also works from a subdirectory, S3, or GitHub Pages.

> Before building for production, make sure every item you want live is set to
> **published** and that the active CV is the one you want to ship.

---

## Security model

| Area | Implementation |
|---|---|
| Credentials | No defaults in code. Created only by `npm run admin:create`; the account lives in SQLite. |
| Password storage | scrypt (N=16384, r=8, p=1, 64-byte key) with a 16-byte random salt per user. |
| Password comparison | `crypto.timingSafeEqual`; a dummy hash is verified for unknown emails so timing doesn't leak account existence. |
| Sessions | Random 256-bit token, stored **hashed** (SHA-256) in `sessions`, never in the cookie. 8-hour expiry, revocable server-side. |
| Cookies | `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`. |
| Logout | POST + CSRF only, so no third-party page can sign you out. Revokes the session row and clears the cookie — replaying the old cookie fails. |
| Rate limiting | 8 failed logins per IP per 15 minutes, counted in `login_attempts`. |
| CSRF | Per-session token checked on every state-changing request (`requireCsrf`), compared in constant time. |
| Authorization | `requireAdmin` gates all of `/admin` and `/api/admin/*` server-side. Hiding a link is never the only defence. |
| SQL injection | Every query uses bound parameters; no string interpolation of user input into SQL. |
| XSS | All output escaped through `escapeHtml`; URLs filtered by `safeUrl` (only `http`/`https`/`mailto`/relative). The admin CSP forbids inline script. |
| Uploads | Magic-byte validation, allow-list of 4 image types + PDF, size caps, random filenames, no execution context. |
| Headers | CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, and HSTS in production. |
| Audit | Every create, update, delete, status change, upload, and login is written to `activity_logs` with admin, IP, and timestamp. |
| Secrets | `.env`, `data/`, `uploads/`, and `dist/` are gitignored. |

Changing your password in **Settings** revokes every other session.

---

## Testing

An end-to-end suite drives a real Chromium browser through the whole product.

```bash
npx playwright install chromium   # once
npm start                         # in another terminal
npm run test:e2e
```

It checks 73 things: the public page at four viewports, all 14 sections and
anchors, scroll reveal, the CV page, login redirect, wrong-password rejection,
cookie flags, all 18 admin pages, sidebar integrity (all 19 sections present and
fitting without scrolling), create → draft-hidden → publish → edit → delete
through the UI, image and CV upload plus malicious-file rejection, responsive
admin, mobile sidebar, logout (including that it is POST-only), session
invalidation, stored-XSS escaping, and that no unexpected 4xx/5xx or console
errors occur.

Configuration via environment:

| Variable | Default | Purpose |
|---|---|---|
| `BASE_URL` | `http://localhost:4173` | Server to test |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | from `.env` | Test account |
| `SHOT_DIR` | `test-results/` | Screenshot output |
| `CHROMIUM_PATH` | Playwright's own Chromium | Custom browser binary |

`CHROMIUM_PATH` is only needed if Playwright's bundled build can't launch on
your machine. Example on Windows:

```powershell
$env:CHROMIUM_PATH="C:\Users\you\AppData\Local\ms-playwright\chromium-1234\chrome-win64\chrome.exe"
npm run test:e2e
```

> The suite intentionally triggers failed logins. Several consecutive runs can
> exhaust the rate limiter; clear it with
> `DELETE FROM login_attempts;` in `data/portfolio.db`.

---

## Project structure

```
server.js              Express app: routing, security headers, uploads
lib/
  config.js            .env loader and paths
  security.js          scrypt hashing, escaping, URL filtering
  db.js                Schema, migrations, seeding, activity log
  seed.js              The portfolio's initial content
  auth.js              Sessions, CSRF, rate limiting
  render.js            Server-side portfolio rendering
  cv-render.js         CV page with a data-driven download link
  entities.js          Content-type registry + field validation
  admin-ui.js          Admin shell, navigation, form controls
  admin-pages.js       Every admin page and handler
  uploads.js           multer + magic-byte validation
admin/assets/          Admin CSS and JS
assets/                Site CSS, JS, fonts, CV styles
scripts/
  create-admin.js      Account creation / password reset
  build.js             Static export to dist/
tests/e2e.js           Playwright end-to-end suite
```

`data/portfolio.db` and `uploads/` are created on first run and are not tracked.

---

## Notes

- **Backups** — copy `data/` and `uploads/` together; the database stores file
  paths, so they only make sense as a pair.
- **Resetting** — deleting `data/portfolio.db` re-seeds the original content
  **and deletes the admin account**. Run `npm run admin:create` afterwards.
- **Maintenance mode** — Settings → *Public visibility* set to `0` serves a 503
  page to visitors while leaving the admin usable.
- **Content is real.** Every CVE, ranking, certification, and award in this
  portfolio is verified. The CMS makes those editable — it does not make them
  more true. Don't publish anything you can't substantiate.
