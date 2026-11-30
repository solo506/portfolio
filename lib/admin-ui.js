import { escapeHtml as e } from './security.js';

const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    profile: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    hero: '<path d="M12 3 4.5 20l7.5-4 7.5 4L12 3Z"/>',
    about: '<circle cx="12" cy="12" r="8.5"/><path d="M12 10.5V17M12 7.4v.2"/>',
    skills: '<path d="M4 6h7M4 12h11M4 18h6"/><circle cx="18" cy="6" r="2"/><circle cx="19" cy="18" r="2"/>',
    experience: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/>',
    projects: '<path d="M3.5 7.5 12 3l8.5 4.5L12 12 3.5 7.5Z"/><path d="M3.5 12.5 12 17l8.5-4.5M3.5 17 12 21.5 20.5 17"/>',
    cv: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    cve: '<path d="M12 3 4.5 6v5.4c0 4.4 3.2 8.3 7.5 9.6 4.3-1.3 7.5-5.2 7.5-9.6V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
    bounty: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3"/>',
    hall: '<path d="M8 3h8v5a4 4 0 0 1-8 0V3Z"/><path d="M8 5H5v2a3 3 0 0 0 3 3M16 5h3v2a3 3 0 0 1-3 3M10 16h4v3h3v2H7v-2h3v-3Z"/>',
    ctf: '<path d="M7 4h10v6a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M10 20h4"/>',
    cert: '<circle cx="12" cy="9" r="5"/><path d="m9 13.5-1.5 7L12 18l4.5 2.5-1.5-7"/>',
    education: '<path d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z"/><path d="M7 11.7V16c0 1.6 2.2 3 5 3s5-1.4 5-3v-4.3"/>',
    media: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="8.5" cy="10" r="1.8"/><path d="m4 18 5-5 3.5 3.5L16 13l4 5"/>',
    contact: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    activity: '<path d="M3 12h4l2.5-6 4 12 2.5-6h5"/>',
    logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M9 8l-4 4 4 4M5 12h11"/>',
};

export function icon(name) {
    // Explicit width/height act as a fallback: CSS still wins, but a missing
    // stylesheet can no longer stretch the glyph to the container's size.
    return `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}

export const NAV = [
    { group: 'Overview', items: [{ key: 'dashboard', href: '/admin', label: 'Dashboard', icon: 'dashboard' }] },
    {
        group: 'Content',
        items: [
            { key: 'profile', href: '/admin/profile', label: 'Profile', icon: 'profile' },
            { key: 'hero', href: '/admin/hero', label: 'Hero', icon: 'hero' },
            { key: 'about', href: '/admin/about', label: 'About', icon: 'about' },
            { key: 'skills', href: '/admin/p/skills', label: 'Skills', icon: 'skills' },
            { key: 'experience', href: '/admin/p/experience', label: 'Experience', icon: 'experience' },
            { key: 'projects', href: '/admin/p/projects', label: 'Projects', icon: 'projects' },
            { key: 'cv', href: '/admin/cv', label: 'CV / Resume', icon: 'cv' },
            { key: 'vulnerabilities', href: '/admin/p/vulnerabilities', label: 'CVE & Research', icon: 'cve' },
            { key: 'bug-bounty', href: '/admin/p/bug-bounty', label: 'Bug Bounty', icon: 'bounty' },
            { key: 'hall-of-fame', href: '/admin/p/hall-of-fame', label: 'Hall of Fame', icon: 'hall' },
            { key: 'ctf', href: '/admin/p/ctf', label: 'CTF', icon: 'ctf' },
            { key: 'certifications', href: '/admin/p/certifications', label: 'Certifications', icon: 'cert' },
            { key: 'education', href: '/admin/p/education', label: 'Education', icon: 'education' },
            { key: 'platforms', href: '/admin/p/platforms', label: 'Platforms', icon: 'skills' },
        ],
    },
    {
        group: 'System',
        items: [
            { key: 'media', href: '/admin/media', label: 'Media Library', icon: 'media' },
            { key: 'contact', href: '/admin/contact', label: 'Contact & Social', icon: 'contact' },
            { key: 'settings', href: '/admin/settings', label: 'Settings', icon: 'settings' },
            { key: 'activity', href: '/admin/activity', label: 'Activity Logs', icon: 'activity' },
        ],
    },
];

export function layout({ title, subtitle = '', active, body, admin, csrf, previewHref = '/' }) {
    const nav = NAV.map((group) => `
            <p class="sidebar-group">${e(group.group)}</p>
            ${group.items.map((item) => `<a class="sidebar-link" href="${item.href}"${active === item.key ? ' aria-current="page"' : ''}>${icon(item.icon)}<span>${e(item.label)}</span></a>`).join('\n            ')}`).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="dark">
    <meta name="theme-color" content="#050708">
    <meta name="robots" content="noindex, nofollow">
    <meta name="csrf-token" content="${e(csrf || '')}">
    <title>${e(title)} — Admin</title>
    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="stylesheet" href="/admin/assets/admin.css">
</head>
<body>
    <div class="admin-shell">
        <aside class="sidebar" id="sidebar" aria-label="Admin navigation">
            <div class="sidebar-head">
                <a class="sidebar-brand" href="/admin"><span>RA</span>/CMS</a>
                <button class="sidebar-close" type="button" data-nav-close aria-label="Close navigation">×</button>
            </div>
            <nav class="sidebar-nav">${nav}
            </nav>
            <div class="sidebar-foot">
                <div class="sidebar-user">
                    <strong>${e(admin?.name || '')}</strong>
                    ${e(admin?.email || '')}
                </div>
                <form method="post" action="/admin/logout">
                    <input type="hidden" name="_csrf" value="${e(csrf || '')}">
                    <button class="btn btn-sm btn-block" type="submit">${icon('logout')} Logout</button>
                </form>
            </div>
        </aside>

        <div class="main">
            <header class="topbar">
                <button class="menu-btn" type="button" data-nav-open aria-label="Open navigation" aria-controls="sidebar" aria-expanded="false">☰</button>
                <div class="topbar-title">
                    <h1>${e(title)}</h1>
                    ${subtitle ? `<p>${e(subtitle)}</p>` : ''}
                </div>
                <div class="topbar-actions">
                    <a class="btn btn-sm" href="${e(previewHref)}" target="_blank" rel="noopener">View site ↗</a>
                </div>
            </header>

            <div class="content">${body}</div>
        </div>
    </div>

    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    <script src="/admin/assets/admin.js" defer></script>
</body>
</html>`;
}

export function loginLayout({ error = '', info = '', email = '', next = '' }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="dark">
    <meta name="theme-color" content="#050708">
    <meta name="robots" content="noindex, nofollow">
    <title>Admin login</title>
    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="stylesheet" href="/admin/assets/admin.css">
</head>
<body>
    <div class="auth-shell">
        <div class="auth-card">
            <div class="auth-brand"><span>&lt;</span>RA<span>/</span>CMS<span>&gt;</span></div>
            <h1 class="auth-title">Admin sign-in</h1>
            <p class="auth-sub">Authorised access only. All attempts are logged.</p>

            ${error ? `<div class="alert alert-error" role="alert">${e(error)}</div>` : ''}
            ${info ? `<div class="alert alert-success" role="status">${e(info)}</div>` : ''}

            <form method="post" action="/admin/login" autocomplete="on">
                <input type="hidden" name="next" value="${e(next)}">
                <div class="field">
                    <label for="email">Email</label>
                    <input id="email" name="email" type="email" autocomplete="username" required value="${e(email)}" ${email ? '' : 'autofocus'}>
                </div>
                <div class="field" style="margin-top:14px">
                    <label for="password">Password</label>
                    <input id="password" name="password" type="password" autocomplete="current-password" required minlength="10" ${email ? 'autofocus' : ''}>
                </div>
                <button class="btn btn-primary btn-block" type="submit" style="margin-top:22px">Sign in</button>
            </form>

            <p class="field-hint" style="margin-top:18px">Sessions expire after 8 hours. Repeated failures are rate limited.</p>
        </div>
    </div>
</body>
</html>`;
}

export function fieldControl(field, value, { idPrefix = '' } = {}) {
    const id = `${idPrefix}${field.name}`;
    const val = value === null || value === undefined ? '' : String(value);
    const req = field.required ? ' required' : '';
    const ph = field.placeholder ? ` placeholder="${e(field.placeholder)}"` : '';
    const help = field.help ? `<span class="field-hint">${e(field.help)}</span>` : '';

    switch (field.type) {
        case 'textarea':
            return `<div class="field field--wide">
                    <label for="${id}">${e(field.label)}</label>
                    <textarea id="${id}" name="${field.name}"${req}${ph}>${e(val)}</textarea>${help}
                </div>`;
        case 'list':
            return `<div class="field field--wide">
                    <label for="${id}">${e(field.label)}</label>
                    <textarea id="${id}" name="${field.name}"${req}${ph}>${e(val.split('|').join('\n'))}</textarea>
                    <span class="field-hint">${e(field.help || 'One entry per line')}</span>
                </div>`;
        case 'links':
            return `<div class="field field--wide">
                    <label for="${id}">${e(field.label)}</label>
                    <textarea id="${id}" name="${field.name}"${req}${ph}>${e(val)}</textarea>
                    <span class="field-hint">${e(field.help || 'Label | URL — one per line')}</span>
                </div>`;
        case 'pairs':
            return `<div class="field field--wide">
                    <label for="${id}">${e(field.label)}</label>
                    <textarea id="${id}" name="${field.name}"${req}${ph}>${e(val.split('|').join('\n'))}</textarea>
                    <span class="field-hint">${e(field.help || 'Label: value — one per line')}</span>
                </div>`;
        case 'select':
            return `<div class="field">
                    <label for="${id}">${e(field.label)}</label>
                    <select id="${id}" name="${field.name}">
                        ${(field.options || []).map((opt) => `<option value="${e(opt)}"${val === opt ? ' selected' : ''}>${e(opt)}</option>`).join('\n                        ')}
                    </select>${help}
                </div>`;
        case 'checkbox':
            return `<div class="field">
                    <label for="${id}">${e(field.label)}</label>
                    <label class="checkbox-row"><input id="${id}" name="${field.name}" type="checkbox"${Number(val) ? ' checked' : ''}> <span>${e(field.help || 'Enabled')}</span></label>
                </div>`;
        case 'image':
            return `<div class="field">
                    <label for="${id}">${e(field.label)}</label>
                    <input id="${id}" name="${field.name}" type="text" value="${e(val)}"${ph} data-media-target>
                    <span class="field-hint">Paste a media URL or <button class="btn btn-sm" type="button" data-media-pick="${id}">choose file</button></span>
                </div>`;
        default:
            return `<div class="field${field.type === 'textarea' ? ' field--wide' : ''}">
                    <label for="${id}">${e(field.label)}</label>
                    <input id="${id}" name="${field.name}" type="${field.type === 'url' ? 'url' : field.type === 'email' ? 'email' : field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}" value="${e(val)}"${req}${ph}>
                    ${help}
                </div>`;
    }
}

export function entityForm(entity, row = {}, { action = '', csrf = '', id = null, submitLabel = 'Save' } = {}) {
    const fields = entity.fields
        .filter((f) => !f.readonly)
        .map((f) => fieldControl(f, row[f.name]))
        .join('\n                ');

    return `<form class="card" data-entity-form data-entity="${e(entity.table)}"${id ? ` data-id="${e(id)}"` : ''} data-action="${e(action)}">
                <input type="hidden" name="_csrf" value="${e(csrf)}">
                <div class="form-grid">
                ${fields}
                </div>
                <div class="form-actions">
                    <button class="btn btn-primary" type="submit">${e(submitLabel)}</button>
                    <a class="btn" href="/admin/p/${e(entity.table)}">Cancel</a>
                    ${id ? `<button class="btn btn-danger" type="button" data-delete-entity="${e(entity.table)}" data-delete-id="${e(id)}">Delete</button>` : ''}
                </div>
            </form>`;
}

export function statusBadge(status) {
    const cls = status === 'published' ? 'badge-published' : status === 'draft' ? 'badge-draft' : 'badge-unpublished';
    return `<span class="badge ${cls}">${e(status)}</span>`;
}

export function errorPage(status, message) {
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex"><title>${status} — ${e(message)}</title>
<link rel="stylesheet" href="/admin/assets/admin.css"></head>
<body><div class="auth-shell"><div class="auth-card" style="text-align:center">
<p style="font-family:var(--font-mono);font-size:.65rem;letter-spacing:.2em;color:var(--text-muted)">ERROR ${status}</p>
<h1 class="auth-title">${e(message)}</h1>
<p class="auth-sub">Return to the <a href="/admin" style="color:var(--accent)">dashboard</a> or the <a href="/" style="color:var(--accent)">public site</a>.</p>
</div></div></body></html>`;
}
