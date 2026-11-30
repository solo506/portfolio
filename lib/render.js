import { all, getSettings, one } from './db.js';
import { escapeHtml as e, safeUrl } from './security.js';
import { config } from './config.js';

/* ---------- helpers ---------- */

function split(value) {
    return String(value ?? '').split('|').map((s) => s.trim()).filter(Boolean);
}

/** Parse "Label ↗|URL" lines into link objects. */
function linkList(raw) {
    return String(raw || '')
        .split('\n')
        .map((line) => line.split('|').map((s) => s.trim()))
        .filter((parts) => parts.length >= 2 && parts[0] && parts[1])
        .map(([label, url]) => ({ label, url: safeUrl(url) }))
        .filter((item) => item.url);
}

function classes(...values) {
    return values.filter(Boolean).join(' ');
}

/** Render a heading whose trailing words are accent-coloured, matching the static markup. */
function accentTitle(title, accent) {
    const t = String(title || '').trim();
    const a = String(accent || '').trim();
    if (!a) return e(t);
    return `${e(t)} <span class="text-accent">${e(a)}</span>`;
}

const cvHref = (cv) => (cv ? `/uploads/${cv.path}` : '/Rony-Ahmed-CV.pdf');

/* ---------- data ---------- */

export function loadPublicData({ preview = false } = {}) {
    const where = preview ? '' : "WHERE status = 'published'";
    return {
        settings: getSettings(),
        profile: one('SELECT * FROM profile WHERE id = 1'),
        sections: Object.fromEntries(all(`SELECT * FROM sections ${where} ORDER BY sort`).map((s) => [s.key, s])),
        stats: all('SELECT * FROM stats ORDER BY sort'),
        skills: all(`SELECT * FROM skills ${where} ORDER BY sort`),
        experience: all(`SELECT * FROM experience ${where} ORDER BY sort`),
        projects: all(`SELECT * FROM projects ${where} ORDER BY sort`),
        vulnerabilities: all(`SELECT * FROM vulnerabilities ${where} ORDER BY sort`),
        bounty: all(`SELECT * FROM bug_bounty ${where} ORDER BY sort`),
        hall: all(`SELECT * FROM hall_of_fame ${where} ORDER BY sort`),
        ctf: all(`SELECT * FROM ctf ${where} ORDER BY sort`),
        certifications: all(`SELECT * FROM certifications ${where} ORDER BY sort`),
        education: all(`SELECT * FROM education ${where} ORDER BY sort`),
        socials: all(`SELECT * FROM social_links ${where} ORDER BY sort`),
        platforms: all(`SELECT * FROM platforms ${where} ORDER BY sort`),
        activeCv: one('SELECT * FROM cvs WHERE is_active = 1 ORDER BY id DESC LIMIT 1'),
    };
}

/* ---------- page ---------- */

export function renderPortfolio(data, { preview = false } = {}) {
    const { settings, profile, sections, stats } = data;
    const origin = config.siteOrigin;
    const title = settings.meta_title || `${profile.display_name} — ${profile.title}`;
    const description = settings.meta_description || profile.summary;
    const cv = cvHref(data.activeCv);
    const navKeys = ['about', 'skills', 'experience', 'projects', 'research', 'bug-bounty', 'hall-of-fame', 'ctf', 'certifications', 'education', 'contact'];
    const roles = split(profile.roles);
    const socials = data.socials;
    const contactSocials = socials.filter((s) => s.group_name === 'social');
    const contactRowsSocials = socials.filter((s) => s.group_name === 'contact');

    const ld = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'WebSite',
                '@id': `${origin}/#website`,
                url: `${origin}/`,
                name: profile.display_name,
                description: `Cybersecurity portfolio of ${profile.display_name}, a security specialist in ${profile.location}.`,
            },
            {
                '@type': 'Person',
                '@id': `${origin}/#person`,
                name: profile.display_name,
                url: `${origin}/`,
                image: `${origin}/${profile.avatar}`,
                jobTitle: profile.title,
                description: settings.meta_description,
                email: profile.email,
                address: { '@type': 'PostalAddress', addressLocality: profile.location, addressCountry: 'BD' },
                sameAs: socials.map((s) => s.url).filter(Boolean),
                knowsAbout: [...new Set(data.skills.flatMap((s) => split(s.items).slice(0, 4)))].slice(0, 18),
                alumniOf: data.education.map((x) => ({ '@type': 'EducationalOrganization', name: x.institution })),
                award: data.vulnerabilities.map((v) => `${v.cve_id} — ${v.cna} reporter credit`),
                hasCredential: data.certifications.map((c) => ({
                    '@type': 'EducationalOccupationalCredential',
                    name: c.title,
                    credentialCategory: c.cert_type.toLowerCase().includes('certification') ? 'certification' : 'certificate',
                    ...(c.issuer ? { recognizedBy: { '@type': 'Organization', name: c.issuer } } : {}),
                })),
            },
            {
                '@type': 'ProfilePage',
                '@id': `${origin}/#webpage`,
                url: `${origin}/`,
                name: title,
                isPartOf: { '@id': `${origin}/#website` },
                about: { '@id': `${origin}/#person` },
                mainEntity: { '@id': `${origin}/#person` },
            },
        ],
    };

    const sectionHead = (key) => {
        const s = sections[key];
        if (!s) return '';
        return `
                <div class="section-head" data-reveal>
                    <p class="eyebrow">${e(s.eyebrow)}</p>
                    <h2 class="section-title" id="${key}-title">${accentTitle(s.title, s.accent)}</h2>
                    <p class="section-lead">${e(s.lead)}</p>
                </div>`;
    };

    const nav = navKeys
        .filter((key) => key === 'contact' || sections[key])
        .map((key) => `<li><a class="nav-link" href="#${key}">${key === 'contact' ? 'Contact' : e(sections[key]?.nav_label || key)}</a></li>`)
        .join('\n                        ');

    /* ---- about ---- */
    const skillCards = data.skills.map((skill, i) => `
                    <article class="${classes('skill-group', skill.wide ? 'skill-group--wide' : '')}" data-reveal${i % 3 ? ` data-delay="${i % 3}"` : ''}>
                        <div class="skill-group-head">
                            <h3>${e(skill.category)}</h3>
                            <span class="skill-count">${String(split(skill.items).length).padStart(2, '0')}</span>
                        </div>
                        <ul class="tag-list">
                            ${split(skill.items).map((item) => `<li>${e(item)}</li>`).join('\n                            ')}
                        </ul>
                    </article>`).join('');

    /* ---- experience ---- */
    const timeline = data.experience.map((item, i) => {
        const links = linkList(item.links);
        return `
                    <li class="timeline-item" data-reveal${i ? ` data-delay="${Math.min(i, 3)}"` : ''}>
                        <div class="timeline-date">${e(item.date_range)}</div>
                        <div class="timeline-body">
                            <span class="badge badge-active">Active</span>
                            <h3>${e(item.title)}</h3>
                            <p>${e(item.role)}</p>
                            <p class="timeline-desc">${e(item.description)}</p>
                            <ul class="timeline-tags">
                                ${split(item.tags).map((tag) => `<li>${e(tag)}</li>`).join('\n                                ')}
                            </ul>${links.length ? `
                            <div class="timeline-links">
                                ${links.map((link) => `<a class="timeline-link" href="${e(link.url)}"${link.url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''}>${e(link.label)}</a>`).join('\n                                ')}
                            </div>` : ''}
                        </div>
                        <span class="timeline-index" aria-hidden="true">${i + 1}</span>
                    </li>`;
    }).join('');

    /* ---- projects ---- */
    const projectCards = data.projects.map((p, i) => {
        const links = linkList(p.links);
        return `
                    <article class="project-card" data-reveal${i ? ` data-delay="${Math.min(i, 3)}"` : ''}>
                        <div class="project-head">
                            <span class="project-kicker">${e(p.kicker)}</span>
                            <span class="project-status">${e(p.badge)}</span>
                        </div>
                        <h3>${e(p.title)}</h3>
                        <p class="project-desc">${e(p.description)}</p>
                        <ul class="project-features">
                            ${split(p.features).map((f) => `<li>${e(f)}</li>`).join('\n                            ')}
                        </ul>
                        <ul class="project-tech">
                            ${split(p.tech).map((t) => `<li>${e(t)}</li>`).join('\n                            ')}
                        </ul>
                        <div class="project-links">
                            ${links.map((link, idx) => `<a class="project-link${idx ? ' project-link--muted' : ''}" href="${e(link.url)}"${link.url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''}>${e(link.label)}</a>`).join('\n                            ')}
                        </div>
                    </article>`;
    }).join('');

    /* ---- research ---- */
    const findingCards = data.vulnerabilities.map((v, i) => {
        const links = linkList(v.links);
        return `
                    <article class="${classes('finding-card', v.wide ? 'finding-card--wide' : '')}" data-reveal${i ? ` data-delay="${Math.min(i, 2)}"` : ''}>
                        <div class="finding-head">
                            <span class="finding-id">${e(v.cve_id)}</span>
                            <span class="finding-severity severity-${e(v.severity_class)}">${e(v.severity_label)}</span>
                        </div>
                        <h3>${e(v.title)}</h3>
                        <p class="finding-sub">${e(v.subtitle)}</p>
                        <p class="finding-summary">${e(v.summary)}</p>
                        <dl class="finding-meta">
                            <div><dt>Affected</dt><dd>${e(v.affected)}</dd></div>
                            <div><dt>Category</dt><dd>${e(v.category)}</dd></div>
                            <div><dt>Severity</dt><dd>${e(v.severity_detail)}</dd></div>
                            <div><dt>Disclosure</dt><dd>${e(v.cna)} · ${e(v.disclosure_date)}</dd></div>
                        </dl>
                        <div class="finding-foot">
                            ${links.map((link) => `<a class="finding-link" href="${e(link.url)}" target="_blank" rel="noopener noreferrer">${e(link.label)}</a>`).join('\n                            ')}
                        </div>
                    </article>`;
    }).join('');

    /* ---- bug bounty ---- */
    const bountyCards = data.bounty.map((b, i) => {
        const links = linkList(b.links);
        return `
                    <article class="${classes('recognition-card', b.wide ? 'recognition-card--wide' : '')}" data-reveal${i ? ` data-delay="${Math.min(i, 2)}"` : ''}>
                        <div class="recognition-head">
                            <div>
                                <span class="recognition-org">${e(b.organization)}</span>
                                <h3>${e(b.title)}</h3>
                            </div>
                            <div class="recognition-seal" aria-hidden="true"><span><strong>CVE</strong>${e(b.seal)}</span></div>
                        </div>
                        <span class="recognition-status">${e(b.status_label)}</span>
                        <p class="recognition-desc">${e(b.description)}</p>
                        <dl class="recognition-meta">
                            <div><dt>Category</dt><dd>${e(b.category)}</dd></div>
                            <div><dt>Recognition</dt><dd>${e(b.recognition)}</dd></div>
                            <div><dt>Date</dt><dd>${e(b.entry_date)}</dd></div>
                            <div><dt>Scope</dt><dd>${e(b.scope)}</dd></div>
                        </dl>
                        <div class="recognition-foot">
                            ${links.map((link) => `<a class="recognition-link" href="${e(link.url)}" target="_blank" rel="noopener noreferrer">${e(link.label)}</a>`).join('\n                            ')}
                        </div>
                    </article>`;
    }).join('');

    /* ---- hall of fame ---- */
    const hallCards = data.hall.map((h, i) => {
        const links = linkList(h.links);
        return `
                    <article class="${classes('recognition-card', h.wide ? 'recognition-card--wide' : '')}" data-reveal${i ? ` data-delay="${Math.min(i, 2)}"` : ''}>
                        <div class="recognition-head">
                            <div>
                                <span class="recognition-org">${e(h.organization)}</span>
                                <h3>${e(h.title)}</h3>
                            </div>
                            <div class="recognition-seal" aria-hidden="true">${h.image ? `<img src="${e(safeUrl(h.image))}" alt="" width="64" height="64" loading="lazy">` : '<span><strong>CVE</strong>Credit</span>'}</div>
                        </div>
                        <span class="recognition-status">${e(h.recognition)}</span>
                        <p class="recognition-desc">${e(h.description)}</p>
                        <dl class="recognition-meta">
                            <div><dt>Organization</dt><dd>${e(h.meta_org || h.organization)}</dd></div>
                            <div><dt>Recognition</dt><dd>${e(h.meta_recognition || h.recognition)}</dd></div>
                            <div><dt>Date</dt><dd>${e(h.entry_date)}</dd></div>
                            <div><dt>Record</dt><dd>${e(h.record)}</dd></div>
                        </dl>${links.length ? `
                        <div class="recognition-foot">
                            ${links.map((link) => `<a class="recognition-link" href="${e(link.url)}" target="_blank" rel="noopener noreferrer">${e(link.label)}</a>`).join('\n                            ')}
                        </div>` : ''}
                    </article>`;
    }).join('');

    /* ---- ctf ---- */
    const ctfCards = data.ctf.map((c, i) => {
        const meta = String(c.meta || '').split('|').map((pair) => {
            const [k, ...rest] = pair.split(':');
            return { k: k.trim(), v: rest.join(':').trim() };
        }).filter((m) => m.k && m.v);
        return `
                    <article class="ctf-card" data-reveal${i ? ` data-delay="${Math.min(i, 2)}"` : ''}>
                        <div class="ctf-head">
                            <span class="ctf-rank">${e(c.rank)}</span>
                            <span class="ctf-badge">${e(c.badge)}</span>
                        </div>
                        <h3>${e(c.title)}</h3>
                        <p class="ctf-platform">${e(c.platform)}</p>
                        <p class="ctf-desc">${e(c.description)}</p>
                        <dl class="ctf-meta">
                            ${meta.map((m) => `<div><dt>${e(m.k)}</dt><dd>${e(m.v)}</dd></div>`).join('\n                            ')}
                        </dl>${c.link_url ? `
                        <div class="ctf-foot">
                            <a class="ctf-link" href="${e(safeUrl(c.link_url))}" target="_blank" rel="noopener noreferrer">${e(c.link_label || 'Profile ↗')}</a>
                        </div>` : ''}
                    </article>`;
    }).join('');

    /* ---- certifications ---- */
    const certCards = data.certifications.map((c, i) => `
                    <article class="cert-card" data-reveal${i ? ` data-delay="${Math.min(i, 3)}"` : ''}>
                        <span class="cert-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24"><path d="M12 3 4.5 6v5.4c0 4.4 3.2 8.3 7.5 9.6 4.3-1.3 7.5-5.2 7.5-9.6V6L12 3Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="m8.8 12 2.1 2.1 4.3-4.3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
                        </span>
                        <div class="cert-info">
                            <span class="cert-type">${e(c.cert_type)}</span>
                            <h3>${c.credential_url ? `<a href="${e(safeUrl(c.credential_url))}" target="_blank" rel="noopener noreferrer">${e(c.title)}</a>` : e(c.title)}</h3>
                            ${c.issuer ? `<p class="cert-issuer">${e(c.issuer)}</p>` : ''}
                        </div>
                        <span class="cert-index" aria-hidden="true">${i + 1}</span>
                    </article>`).join('');

    /* ---- education ---- */
    const eduCards = data.education.map((x, i) => `
                    <article class="edu-card" data-reveal${i ? ` data-delay="${Math.min(i, 2)}"` : ''}>
                        <span class="edu-index" aria-hidden="true">${i + 1}</span>
                        <h3>${e(x.institution)}</h3>
                        <p>${e(x.qualification)}</p>
                        <span class="edu-type">${e(x.edu_type)}</span>
                    </article>`).join('');

    /* ---- platforms ---- */
    const platformCards = data.platforms.map((p, i) => `
                    <article class="platform-card" data-reveal${i ? ` data-delay="${Math.min(i, 1)}"` : ''}>
                        <div class="platform-head">
                            <span class="platform-mark">${e(p.label)}</span>
                            <span class="platform-badge">${e(p.badge)}</span>
                        </div>
                        <h3>${e(p.label)}</h3>
                        <p>${e(p.description)}</p>
                        <div class="platform-stats">
                            ${split(p.stats).map((s) => `<span class="platform-stat">${e(s)}</span>`).join('\n                            ')}
                        </div>
                        <div class="platform-foot">
                            <a class="platform-link" href="${e(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer">${e(p.link_label || 'View profile ↗')}</a>
                        </div>
                    </article>`).join('');

    /* ---- contact ---- */
    const contactRow = (row) => `
                        <a class="contact-row" href="${e(safeUrl(row.url, { allowMailto: true, allowRelative: false }))}"${row.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>
                            <span class="contact-label">${e(row.label)}</span>
                            <span class="contact-value">${e(row.value)}</span>
                            <span class="contact-arrow" aria-hidden="true">↗</span>
                        </a>`;

    const contactRows = [
        { label: 'Email', value: profile.email, url: `mailto:${profile.email}`, external: false },
        ...contactSocials.map((s) => ({ label: s.label, value: s.value, url: s.url, external: true })),
        ...contactRowsSocials.map((s) => ({ label: s.label, value: s.value, url: s.url, external: true })),
    ].map(contactRow).join('');

    /* ---- page ---- */
    return `<!DOCTYPE html>
<html lang="en" class="no-js">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="dark">
    <meta name="theme-color" content="#06080a">

    <title>${e(title)}</title>
    <meta name="description" content="${e(description)}">
    <meta name="keywords" content="${e(settings.meta_keywords || '')}">
    <meta name="author" content="${e(profile.display_name)}">
    <meta name="robots" content="${preview ? 'noindex, nofollow' : 'index, follow'}">
    <link rel="canonical" href="${e(origin)}/">

    <!-- Icons -->
    <link rel="icon" href="favicon.ico" sizes="any">
    <link rel="icon" type="image/png" sizes="32x32" href="favicon-32x32.png">
    <link rel="apple-touch-icon" href="apple-touch-icon.png">
    <link rel="manifest" href="site.webmanifest">

    <!-- Open Graph -->
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${e(profile.display_name)}">
    <meta property="og:title" content="${e(title)}">
    <meta property="og:description" content="${e(description)}">
    <meta property="og:url" content="${e(origin)}/">
    <meta property="og:image" content="${e(origin)}/og-image.jpg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Portrait and title of ${e(profile.display_name)}, ${e(profile.title)}.">
    <meta property="og:locale" content="en_US">

    <!-- Twitter -->
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${e(title)}">
    <meta name="twitter:description" content="${e(description)}">
    <meta name="twitter:image" content="${e(origin)}/og-image.jpg">
    <meta name="twitter:image:alt" content="Portrait and title of ${e(profile.display_name)}, ${e(profile.title)}.">

    <!-- Fonts: local, preloaded, no third-party requests -->
    <link rel="preload" href="assets/fonts/poppins-400.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="assets/fonts/poppins-600.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="assets/fonts/jetbrains-mono-var-latin.woff2" as="font" type="font/woff2" crossorigin>

    <link rel="stylesheet" href="style.css">

    <script>
        document.documentElement.classList.remove('no-js');
        document.documentElement.classList.add('js');
    </script>
    <noscript>
        <style>
            [data-reveal] { opacity: 1 !important; transform: none !important; }
        </style>
    </noscript>

    <!-- Structured data: Person + ProfilePage + WebSite -->
    <script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body id="top">
    <a class="skip-link" href="#main">Skip to content</a>

    <div class="load-bar" aria-hidden="true"></div>
    <div class="scroll-progress" aria-hidden="true"><span></span></div>

    <header class="site-header" id="siteHeader">
        <div class="container header-inner">
            <a class="brand" href="#top" aria-label="RA — ${e(profile.display_name)}, home">
                <span class="brand-mark" aria-hidden="true"><span class="brand-bracket">&lt;</span>RA<span class="brand-slash">/</span><span class="brand-bracket">&gt;</span></span>
                <span class="brand-status" aria-hidden="true"></span>
            </a>

            <nav class="site-nav" aria-label="Primary">
                <button class="nav-toggle" id="navToggle" type="button" aria-expanded="false" aria-controls="navPanel" aria-label="Open navigation">
                    <span></span><span></span><span></span>
                </button>

                <div class="nav-panel" id="navPanel">
                    <ul class="nav-menu">
                        ${nav}
                    </ul>

                    <div class="nav-mobile-foot">
                        <p class="nav-mobile-label">Direct</p>
                        <a href="mailto:${e(profile.email)}">${e(profile.email)}</a>
                        ${contactSocials.map((s) => `<a href="${e(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">${e(s.label)} ↗</a>`).join('\n                        ')}
                        <a href="${e(cv)}" download>Download CV ↓</a>
                    </div>
                </div>
            </nav>

            <a class="header-cta" href="#contact">Let's talk <span aria-hidden="true">↗</span></a>
        </div>
    </header>

    <main id="main" tabindex="-1">
        <section class="hero" id="hero" aria-labelledby="hero-title">
            <div class="hero-bg" aria-hidden="true">
                <span class="hero-glow hero-glow--one"></span>
                <span class="hero-glow hero-glow--two"></span>
                <span class="hero-horizon"></span>
                <span class="hero-coordinate">${e(profile.coordinates)}</span>
                <div class="hero-portal" aria-hidden="true"></div>
            </div>

            <div class="container hero-grid">
                <div class="hero-copy">
                    <p class="eyebrow hero-eyebrow" data-reveal>
                        <span class="eyebrow-dot" aria-hidden="true"></span>
                        ${e(profile.title)} <span class="eyebrow-sep">/</span> ${e(settings.hero_eyebrow_suffix || 'Portfolio 2026')}
                    </p>

                    <h1 class="hero-title" id="hero-title" data-reveal data-delay="1">
                        <span class="hero-line">${e(profile.first_name)}</span>
                        <span class="hero-line hero-line--outline">${e(profile.last_name)}</span>
                    </h1>

                    <p class="hero-roles" data-reveal data-delay="2">
                        ${roles.map((role) => `<span>${e(role)}</span>`).join('\n                        ')}
                    </p>

                    <p class="hero-lead" data-reveal data-delay="3">
                        ${e(profile.tagline)}
                    </p>

                    <div class="hero-actions" data-reveal data-delay="4">
                        <a class="btn btn-primary" href="${e(settings.hero_cta_primary_href || '#contact')}">
                            ${e(settings.hero_cta_primary_label || 'Start a conversation')}
                            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                        </a>
                        <a class="btn btn-ghost" href="${e(settings.hero_cta_secondary_href || '#about')}">
                            ${e(settings.hero_cta_secondary_label || 'Explore profile')}
                            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                        </a>
                    </div>

                    <dl class="hero-meta" data-reveal data-delay="5">
                        <div>
                            <dt>Based in</dt>
                            <dd>${e(profile.location)}</dd>
                        </div>
                        <div>
                            <dt>Focus</dt>
                            <dd>${e(settings.summary_focus_title || 'Web Application Security')}</dd>
                        </div>
                        <div>
                            <dt>Platforms</dt>
                            <dd><a href="#platforms">${e(settings.dossier_platforms || '')}</a></dd>
                        </div>
                    </dl>

                    <p class="hero-credit" data-reveal data-delay="5">
                        <span class="badge-dot" aria-hidden="true"></span>
                        Public CVE credits
                        ${data.vulnerabilities.map((v, i) => `${i ? '<span class="hero-credit-sep" aria-hidden="true">·</span>' : ''}<a href="${e(safeUrl(v.links ? linkList(v.links).find((l) => /cve\.org/i.test(l.label))?.url || linkList(v.links)[0]?.url || '#research' : '#research'))}" target="_blank" rel="noopener noreferrer">${e(v.cve_id)}</a>`).join('\n                        ')}
                    </p>
                </div>

                <div class="hero-visual" data-reveal data-delay="2">
                    <div class="portrait-frame" data-parallax data-speed="0.035">
                        <div class="portrait-glow" aria-hidden="true"></div>
                        <figure class="portrait">
                            <picture>
                                <source type="image/webp" srcset="assets/images/roni-ahmed-480.webp 480w, assets/images/roni-ahmed-960.webp 960w" sizes="(max-width: 760px) 78vw, (max-width: 1100px) 42vw, 420px">
                                <img src="${e(profile.avatar)}" srcset="assets/images/roni-ahmed-480.jpg 480w, assets/images/roni-ahmed-960.jpg 960w" sizes="(max-width: 760px) 78vw, (max-width: 1100px) 42vw, 420px" alt="Portrait of ${e(profile.display_name)}" width="480" height="462" fetchpriority="high" decoding="async">
                            </picture>
                            <figcaption>${e(settings.hero_portrait_caption || 'Profile / 01')}</figcaption>
                        </figure>
                        <div class="portrait-badge"><span class="badge-dot" aria-hidden="true"></span> ${e(settings.hero_badge || 'Focus / Web Security')}</div>
                        <span class="portrait-corner portrait-corner--tl" aria-hidden="true"></span>
                        <span class="portrait-corner portrait-corner--br" aria-hidden="true"></span>
                    </div>
                    <p class="hero-caption" aria-hidden="true">${e(settings.hero_caption || profile.coordinates)}</p>
                </div>
            </div>

            <div class="hero-portal" aria-hidden="true"></div>

            <a class="scroll-cue" href="#about" aria-label="Scroll to explore the about section">
                <span>Scroll to explore</span>
                <span class="scroll-line" aria-hidden="true"></span>
            </a>
        </section>

        <section class="section about" id="about" aria-labelledby="about-title">
            <div class="container">${sectionHead('about')}

                <div class="about-grid">
                    <div class="about-copy" data-reveal>
                        <p>${e(profile.summary)}</p>
                        <p>${e(settings.about_secondary || '')}</p>
                        <p class="about-note"><span class="note-line" aria-hidden="true"></span> ${e(settings.about_note || '')}</p>
                    </div>

                    <aside class="dossier" data-reveal data-delay="1" aria-label="Profile details">
                        <div class="dossier-head">
                            <span>PROFILE.LOG</span>
                            <span class="dossier-status"><span class="badge-dot" aria-hidden="true"></span> ACTIVE</span>
                        </div>
                        <dl class="dossier-list">
                            <div><dt>Focus</dt><dd>${e(settings.summary_focus_title || '')}</dd></div>
                            <div><dt>Location</dt><dd>${e(profile.location)}</dd></div>
                            <div><dt>Activity</dt><dd>${e(settings.dossier_activity || '')}</dd></div>
                            <div><dt>Platforms</dt><dd>${e(settings.dossier_platforms || '')}</dd></div>
                            <div><dt>CVE credits</dt><dd>${data.vulnerabilities.length} · VulDB CNA</dd></div>
                        </dl>
                        <p class="dossier-foot"><span aria-hidden="true">&gt;</span> <a href="#research">View public research ↗</a></p>
                    </aside>
                </div>

                <div class="summary-block" data-reveal data-delay="1">
                    <p class="eyebrow">Professional summary</p>
                    <div class="summary-band">
                        <article class="summary-item">
                            <span class="summary-label">Focus</span>
                            <h3>${e(settings.summary_focus_heading || settings.summary_focus_title || '')}</h3>
                            <p>${e(settings.summary_focus_body || '')}</p>
                        </article>
                        <article class="summary-item">
                            <span class="summary-label">Method</span>
                            <h3>${e(settings.summary_method_title || '')}</h3>
                            <p>${e(settings.summary_method_body || '')}</p>
                        </article>
                        <article class="summary-item">
                            <span class="summary-label">Currently</span>
                            <h3>${e(settings.summary_current_title || '')}</h3>
                            <p>${e(settings.summary_current_body || '')}</p>
                        </article>
                    </div>
                </div>

                <div class="about-stats" data-reveal data-delay="2">
                    ${stats.map((s) => `<div class="stat">
                        <span class="stat-label">${e(s.label)}</span>
                        <span class="stat-value" data-count="${e(s.value)}">${e(s.value)}</span>
                    </div>`).join('\n                    ')}
                </div>
            </div>
        </section>

        <section class="section skills" id="skills" aria-labelledby="skills-title">
            <div class="container">${sectionHead('skills')}

                <div class="skills-grid">${skillCards}
                </div>
            </div>
        </section>

        <section class="section experience" id="experience" aria-labelledby="experience-title">
            <div class="container">${sectionHead('experience')}

                <ol class="timeline">${timeline}
                </ol>
            </div>
        </section>

        <section class="section projects" id="projects" aria-labelledby="projects-title">
            <div class="container">${sectionHead('projects')}

                <div class="project-grid">${projectCards}
                </div>
            </div>
        </section>

        <section class="section cv" id="cv" aria-labelledby="cv-title">
            <div class="container">${sectionHead('cv')}

                <div class="cv-panel" data-reveal>
                    <div class="cv-copy">
                        <p class="eyebrow">${e(profile.display_name)} / 2026</p>
                        <h3 class="cv-title">${settings.cv_heading || 'Security work,<br>documented.'}</h3>
                        <p class="cv-text">${e(settings.cv_intro || '')}</p>
                        <div class="cv-actions">
                            <a class="btn btn-primary" href="${e(cv)}" download>
                                Download CV (PDF)
                                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                            </a>
                            <a class="btn btn-ghost" href="${e(settings.cv_page_url || '/cv.html')}">
                                View online
                                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                            </a>
                        </div>
                        <div class="cv-facts">
                            <div class="cv-fact"><span>Updated</span><strong>${e(settings.cv_updated || '')}</strong></div>
                            <div class="cv-fact"><span>Format</span><strong>${e(settings.cv_format || 'PDF · A4')}</strong></div>
                            <div class="cv-fact"><span>Focus</span><strong>${e(settings.cv_focus || '')}</strong></div>
                            <div class="cv-fact"><span>Public research</span><strong>${data.vulnerabilities.length} CVEs · VulDB CNA</strong></div>
                        </div>
                    </div>
                    <div class="cv-preview" aria-hidden="true">
                        <div class="cv-paper">
                            <div class="cv-paper-head">
                                <div>
                                    <div class="cv-paper-name">${e(profile.display_name)}</div>
                                    <div class="cv-paper-role">${e(profile.title)}</div>
                                </div>
                                <div class="cv-paper-tag">CV / 2026</div>
                            </div>
                            <div class="cv-paper-lines">
                                <span class="cv-paper-line"></span>
                                <span class="cv-paper-line cv-paper-line--short"></span>
                                <span class="cv-paper-line"></span>
                                <span class="cv-paper-line cv-paper-line--accent"></span>
                                <span class="cv-paper-line cv-paper-line--short"></span>
                                <span class="cv-paper-line"></span>
                            </div>
                            <div class="cv-paper-meta">
                                <span>${e(settings.cv_paper_location || profile.location)}</span>
                                <span>${e(profile.email)}</span>
                            </div>
                        </div>
                        <p class="cv-note">Print-ready · A4 · verified content</p>
                    </div>
                </div>
            </div>
        </section>

        <section class="section research" id="research" aria-labelledby="research-title">
            <div class="container">${sectionHead('research')}

                <div class="subhead subhead--first" data-reveal>
                    <h3>CVE &amp; vulnerability research</h3>
                    <p>Published records with vendor coordination, severity context, and public references.</p>
                </div>

                <div class="research-grid">${findingCards}
                </div>

                <div class="subhead" data-reveal>
                    <h3>${e(settings.research_practice_title || 'Security research practice')}</h3>
                    <p>${e(settings.research_practice_lead || '')}</p>
                </div>

                <div class="note-panel" data-reveal>
                    <span class="badge-dot" aria-hidden="true"></span>
                    <p><strong>Method:</strong> ${e(settings.research_method || '')}</p>
                </div>
            </div>
        </section>

        <section class="section bug-bounty" id="bug-bounty" aria-labelledby="bug-bounty-title">
            <div class="container">${sectionHead('bug-bounty')}

                <div class="recognition-grid">${bountyCards}
                </div>

                <div class="note-panel" data-reveal>
                    <span class="badge-dot" aria-hidden="true"></span>
                    <p><strong>Disclosure note:</strong> ${e(settings.disclosure_note || '')}</p>
                </div>
            </div>
        </section>

        <section class="section hall-of-fame" id="hall-of-fame" aria-labelledby="hall-of-fame-title">
            <div class="container">${sectionHead('hall-of-fame')}

                <div class="recognition-grid">${hallCards}
                </div>

                <div class="note-panel" data-reveal>
                    <span class="badge-dot" aria-hidden="true"></span>
                    <p><strong>Verified only:</strong> ${e(settings.hall_note || '')}</p>
                </div>
            </div>
        </section>

        <section class="section ctf" id="ctf" aria-labelledby="ctf-title">
            <div class="container">${sectionHead('ctf')}

                <div class="ctf-grid">${ctfCards}
                </div>

                <div class="note-panel" data-reveal>
                    <span class="badge-dot" aria-hidden="true"></span>
                    <p><strong>Snapshot:</strong> ${e(settings.ctf_note || '')}</p>
                </div>
            </div>
        </section>

        <section class="section certifications" id="certifications" aria-labelledby="certifications-title">
            <div class="container">${sectionHead('certifications')}

                <div class="cert-grid">${certCards}
                </div>

                <p class="cert-note" data-reveal>${e(settings.certifications_note || '')}</p>
            </div>
        </section>

        <section class="section education" id="education" aria-labelledby="education-title">
            <div class="container">${sectionHead('education')}

                <div class="education-grid">${eduCards}
                </div>

                <p class="edu-note" data-reveal>${e(settings.education_note || '')}</p>
            </div>
        </section>

        <section class="section platforms" id="platforms" aria-labelledby="platforms-title">
            <div class="container">${sectionHead('platforms')}

                <div class="platform-grid">${platformCards}
                </div>

                <div class="note-panel" data-reveal>
                    <span class="badge-dot" aria-hidden="true"></span>
                    <p><strong>Public links only:</strong> ${e(settings.platform_note || '')}</p>
                </div>
            </div>
        </section>

        <section class="section contact" id="contact" aria-labelledby="contact-title">
            <div class="container contact-grid">
                <div class="contact-copy" data-reveal>
                    <p class="eyebrow">Contact</p>
                    <h2 class="contact-title" id="contact-title">Let's start a <span class="text-accent">conversation.</span></h2>
                    <p class="section-lead">${e(settings.contact_lead || '')}</p>

                    <div class="contact-links">${contactRows}
                    </div>

                    <div class="contact-actions">
                        <a class="btn btn-ghost" href="${e(cv)}" download>
                            Download CV
                            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                        </a>
                        <button class="copy-email" type="button" data-copy="${e(profile.email)}">
                            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
                            Copy email address
                        </button>
                    </div>

                    <p class="contact-note">${e(settings.contact_note || '')}</p>
                </div>

                <form class="contact-form" id="contactForm" action="mailto:${e(profile.email)}" method="post" enctype="text/plain" data-reveal data-delay="1">
                    <div class="form-head">
                        <span>Direct message</span>
                        <span class="form-note">Opens your email app</span>
                    </div>

                    <div class="field">
                        <label for="name">Name</label>
                        <input id="name" name="name" type="text" autocomplete="name" required minlength="2" placeholder="Your name" aria-describedby="nameError">
                        <span class="field-error" id="nameError" role="alert"></span>
                    </div>

                    <div class="field">
                        <label for="email">Email</label>
                        <input id="email" name="email" type="email" autocomplete="email" required placeholder="you@example.com" aria-describedby="emailError">
                        <span class="field-error" id="emailError" role="alert"></span>
                    </div>

                    <div class="field">
                        <label for="message">Message</label>
                        <textarea id="message" name="message" rows="4" required minlength="10" placeholder="What would you like to talk about?" aria-describedby="messageError"></textarea>
                        <span class="field-error" id="messageError" role="alert"></span>
                    </div>

                    <button class="btn btn-primary form-submit" type="submit">
                        Compose email
                        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    </button>
                    <p class="form-status" id="formStatus" role="status" aria-live="polite"></p>
                </form>
            </div>
        </section>
    </main>

    <footer class="site-footer">
        <div class="container">
            <div class="footer-top">
                <a class="brand" href="#top" aria-label="RA — ${e(profile.display_name)}, back to top">
                    <span class="brand-mark" aria-hidden="true"><span class="brand-bracket">&lt;</span>RA<span class="brand-slash">/</span><span class="brand-bracket">&gt;</span></span>
                </a>
                <p>${e(settings.footer_note || '')}</p>
                <a class="back-to-top" href="#top">Back to top <span aria-hidden="true">↑</span></a>
            </div>

            <div class="footer-bottom">
                <p>&copy; <span data-year>2026</span> ${e(profile.display_name)}. All rights reserved.</p>
                <nav class="footer-nav" aria-label="Footer">
                    <a href="#about">About</a>
                    <a href="#skills">Skills</a>
                    <a href="#experience">Experience</a>
                    <a href="#projects">Projects</a>
                    <a href="#research">Research</a>
                    <a href="#ctf">CTF</a>
                    <a href="#certifications">Certifications</a>
                    <a href="#contact">Contact</a>
                    <a href="/cv.html">CV</a>
                </nav>
                <div class="footer-social" aria-label="Social links">
                    ${contactSocials.map((s) => `<a href="${e(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">${e(s.label)} ↗</a>`).join('\n                    ')}
                </div>
            </div>
        </div>
        <div class="footer-mark" aria-hidden="true">RA</div>
    </footer>

    <div class="toast" id="toast" role="status" aria-live="polite"></div>

    <script src="script.js" defer></script>
</body>
</html>`;
}
