import { all, getSettings, logActivity, one, run, setSetting } from './db.js';
import { getEntity, normalizePayload } from './entities.js';
import { escapeHtml as e, safeUrl, normalizeStatus } from './security.js';
import { layout, fieldControl, statusBadge, errorPage } from './admin-ui.js';
import { config } from './config.js';

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function msg(req) {
    const ok = req.query.ok ? String(req.query.ok) : '';
    const err = req.query.err ? String(req.query.err) : '';
    return `${err ? `<div class="alert alert-error" role="alert">${e(err)}</div>` : ''}${ok ? `<div class="alert alert-success" role="status">${e(ok)}</div>` : ''}`;
}

function redirect(res, path, { ok = '', err = '' } = {}) {
    const params = new URLSearchParams();
    if (ok) params.set('ok', ok);
    if (err) params.set('err', err);
    const qs = params.toString();
    res.redirect(`${path}${qs ? `?${qs}` : ''}`);
}

export function ctx(req, title, active, body, opts = {}) {
    return layout({
        title,
        subtitle: opts.subtitle || '',
        active,
        body,
        admin: req.admin,
        csrf: req.session?.csrf_token || '',
        previewHref: opts.previewHref || '/?preview=1',
    });
}

/* ------------------------------------------------------------------ */
/* dashboard                                                           */
/* ------------------------------------------------------------------ */

function count(table, where = '') {
    return Number(one(`SELECT COUNT(*) AS c FROM ${table} ${where}`)?.c || 0);
}

export function dashboardPage(req, res) {
    const stats = [
        { label: 'Projects', value: count('projects'), href: '/admin/p/projects' },
        { label: 'Certifications', value: count('certifications'), href: '/admin/p/certifications' },
        { label: 'CTF achievements', value: count('ctf'), href: '/admin/p/ctf' },
        { label: 'Vulnerability reports', value: count('vulnerabilities'), href: '/admin/p/vulnerabilities' },
        { label: 'Bug bounty entries', value: count('bug_bounty'), href: '/admin/p/bug-bounty' },
        { label: 'Hall of Fame', value: count('hall_of_fame'), href: '/admin/p/hall-of-fame' },
        { label: 'CVE records', value: count('vulnerabilities', "WHERE cve_id LIKE 'CVE-%'"), href: '/admin/p/vulnerabilities' },
        { label: 'CV files', value: count('cvs'), href: '/admin/cv' },
    ];

    const statuses = [
        ['published', "status = 'published'"],
        ['draft', "status = 'draft'"],
        ['unpublished', "status = 'unpublished'"],
    ].map(([label, where]) => {
        const tables = ['skills', 'experience', 'projects', 'vulnerabilities', 'bug_bounty', 'hall_of_fame', 'ctf', 'certifications', 'education', 'social_links', 'platforms'];
        const total = tables.reduce((sum, t) => sum + count(t, `WHERE ${where}`), 0);
        return { label, total };
    });
    const contentTotal = ALL_CONTENT_REDUCERS();

    const activity = all(
        `SELECT a.*, u.name AS admin_name FROM activity_logs a
         LEFT JOIN admin_users u ON u.id = a.admin_id
         ORDER BY a.id DESC LIMIT 12`,
    );

    const activeCv = one('SELECT * FROM cvs WHERE is_active = 1 ORDER BY id DESC LIMIT 1');
    const settings = getSettings();

    const body = `
        ${msg(req)}
        <div class="grid grid-4" style="margin-bottom:20px">
            ${stats.map((s) => `<a class="stat-card" href="${s.href}" style="text-decoration:none;color:inherit">
                <span class="stat-label">${e(s.label)}</span>
                <span class="stat-value">${e(String(s.value))}</span>
            </a>`).join('\n            ')}
        </div>

        <div class="grid grid-2">
            <section class="card">
                <div class="card-head">
                    <div>
                        <h2 class="card-title">Content status</h2>
                        <p class="card-sub">Across all publishable collections</p>
                    </div>
                    <span class="badge badge-neutral">${contentTotal} items</span>
                </div>
                <div class="grid grid-3">
                    ${statuses.map((s) => `<div>
                        <span class="stat-label">${e(s.label)}</span>
                        <span class="stat-value is-text">${s.total}</span>
                    </div>`).join('\n                    ')}
                </div>
                <div class="form-actions">
                    <a class="btn btn-sm" href="/admin/p/projects">Manage content</a>
                    <a class="btn btn-sm" href="/?preview=1" target="_blank" rel="noopener">Preview site ↗</a>
                </div>
            </section>

            <section class="card">
                <div class="card-head">
                    <div>
                        <h2 class="card-title">Site &amp; CV</h2>
                        <p class="card-sub">Publishing state and downloadable CV</p>
                    </div>
                </div>
                <dl class="activity-item" style="justify-content:space-between">
                    <dt>Public visibility</dt>
                    <dd>${settings.site_visible === '1' ? '<span class="badge badge-published">visible</span>' : '<span class="badge badge-unpublished">hidden</span>'}</dd>
                </dl>
                <dl class="activity-item" style="justify-content:space-between">
                    <dt>Active CV</dt>
                    <dd>${activeCv ? e(activeCv.original_name) : '<span class="badge badge-draft">fallback PDF</span>'}</dd>
                </dl>
                <dl class="activity-item" style="justify-content:space-between">
                    <dt>SEO title length</dt>
                    <dd>${String(settings.meta_title || '').length} chars</dd>
                </dl>
                <div class="form-actions">
                    <a class="btn btn-sm" href="/admin/cv">CV / Resume</a>
                    <a class="btn btn-sm" href="/admin/settings">Settings</a>
                </div>
            </section>
        </div>

        <section class="card" style="margin-top:20px">
            <div class="card-head">
                <div>
                    <h2 class="card-title">Quick actions</h2>
                    <p class="card-sub">Jump straight into the most common edits</p>
                </div>
            </div>
            <div class="quick-actions">
                ${[
                    ['/admin/p/projects/new', 'New project'],
                    ['/admin/p/vulnerabilities/new', 'New CVE record'],
                    ['/admin/p/ctf/new', 'New CTF result'],
                    ['/admin/p/certifications/new', 'New certification'],
                    ['/admin/cv', 'Upload CV'],
                    ['/admin/media', 'Upload media'],
                    ['/admin/profile', 'Edit profile'],
                    ['/admin/settings', 'Site settings'],
                ].map(([href, label]) => `<a class="quick-action" href="${href}">${e(label)}</a>`).join('\n                ')}
            </div>
        </section>

        <section class="card" style="margin-top:20px">
            <div class="card-head">
                <div>
                    <h2 class="card-title">Recent activity</h2>
                    <p class="card-sub">Latest admin actions</p>
                </div>
                <a class="btn btn-sm" href="/admin/activity">View all</a>
            </div>
            ${activity.length ? activity.map((a) => `<div class="activity-item">
                <span class="activity-dot" aria-hidden="true"></span>
                <div style="flex:1">
                    <strong>${e(a.action)}</strong>${a.entity ? ` · ${e(a.entity)}${a.entity_id ? ` #${e(a.entity_id)}` : ''}` : ''}
                    ${a.detail ? `<div class="cell-sub">${e(a.detail)}</div>` : ''}
                </div>
                <span class="activity-time">${e(new Date(a.created_at).toLocaleString())}</span>
            </div>`).join('\n            ') : '<div class="empty">No activity recorded yet.</div>'}
        </section>`;

    res.send(ctx(req, 'Dashboard', 'dashboard', body, { subtitle: 'Portfolio control centre' }));
}

function ALL_CONTENT_REDUCERS() {
    const tables = ['skills', 'experience', 'projects', 'vulnerabilities', 'bug_bounty', 'hall_of_fame', 'ctf', 'certifications', 'education', 'social_links', 'platforms'];
    return tables.reduce((sum, t) => sum + count(t), 0);
}

/* ------------------------------------------------------------------ */
/* entity list / form                                                  */
/* ------------------------------------------------------------------ */

export function entityListPage(req, res) {
    const entity = getEntity(req.params.entity);
    if (!entity) return res.status(404).send(errorPage(404, 'Not found'));

    const rows = all(`SELECT * FROM ${entity.table} ORDER BY ${entity.order}`);
    const idField = entity.idField || 'id';
    const titleFields = ['title', 'category', 'label', 'cve_id', 'institution', 'display_name', 'organization', 'filename', 'key'];
    const titleField = titleFields.find((f) => entity.fields.some((x) => x.name === f)) || 'id';

    const body = `
        ${msg(req)}
        <div class="card-head">
            <div>
                <h2 class="card-title">${e(entity.label)}</h2>
                <p class="card-sub">${rows.length} item${rows.length === 1 ? '' : 's'} · drafts and unpublished content stay off the public site</p>
            </div>
            <a class="btn btn-primary btn-sm" href="/admin/p/${e(req.params.entity)}/new">New ${e(entity.singular.toLowerCase())}</a>
        </div>

        ${rows.length ? `<div class="table-wrap">
            <table class="data">
                <thead>
                    <tr>
                        <th>${e(titleField)}</th>
                        <th>Status</th>
                        <th>Order</th>
                        <th style="text-align:right">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.map((row) => {
                        const id = row[idField];
                        const title = row[titleField] ?? '';
                        return `<tr>
                        <td>
                            <div class="cell-main">${e(String(title))}</div>
                            ${row.description ? `<div class="cell-sub">${e(String(row.description).slice(0, 90))}${String(row.description).length > 90 ? '…' : ''}</div>` : ''}
                        </td>
                        <td>${statusBadge(row.status || 'published')}</td>
                        <td class="cell-sub">${e(String(row.sort ?? 0))}</td>
                        <td>
                            <div class="cell-actions" style="justify-content:flex-end">
                                <a class="btn btn-sm" href="/admin/p/${e(req.params.entity)}/${encodeURIComponent(id)}">Edit</a>
                                <form method="post" action="/admin/p/${e(req.params.entity)}/${encodeURIComponent(id)}/status" data-confirm="Change publish status for this item?">
                                    <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                                    <input type="hidden" name="status" value="${row.status === 'published' ? 'draft' : 'published'}">
                                    <button class="btn btn-sm" type="submit">${row.status === 'published' ? 'Unpublish' : 'Publish'}</button>
                                </form>
                                <form method="post" action="/admin/p/${e(req.params.entity)}/${encodeURIComponent(id)}/delete" data-confirm="Delete this item? This cannot be undone.">
                                    <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                                    <button class="btn btn-sm btn-danger" type="submit">Delete</button>
                                </form>
                            </div>
                        </td>
                    </tr>`;
                    }).join('\n                    ')}
                </tbody>
            </table>
        </div>` : `<div class="empty">No ${e(entity.label.toLowerCase())} yet. <a href="/admin/p/${e(req.params.entity)}/new" style="color:var(--accent)">Create the first entry</a>.</div>`}`;

    res.send(ctx(req, entity.label, req.params.entity, body, { subtitle: `Content · ${entity.label}` }));
}

export function entityFormPage(req, res) {
    const entity = getEntity(req.params.entity);
    if (!entity) return res.status(404).send(errorPage(404, 'Not found'));

    const idField = entity.idField || 'id';
    const isNew = req.params.id === 'new' || req.params.id === undefined;
    let row = {};
    if (!isNew) {
        row = one(`SELECT * FROM ${entity.table} WHERE ${idField} = ?`, [req.params.id]);
        if (!row) return res.status(404).send(errorPage(404, 'Item not found'));
    }

    const fields = entity.fields.filter((f) => !f.readonly).map((f) => fieldControl(f, row[f.name] ?? '')).join('\n                ');

    const TITLE_CANDIDATES = ['title', 'category', 'label', 'cve_id', 'institution', 'display_name', 'organization', 'key'];
    const titleField = entity.fields.find((f) => TITLE_CANDIDATES.includes(f.name))?.name;
    const subject = String((titleField ? row[titleField] : row[idField]) ?? '');

    const body = `
        ${msg(req)}
        <div class="card-head">
            <div>
                <h2 class="card-title">${isNew ? 'New' : 'Edit'} ${e(entity.singular.toLowerCase())}</h2>
                <p class="card-sub">${isNew ? 'Saved items enter as drafts until published' : `Editing ${e(subject)}`}</p>
            </div>
            <a class="btn btn-sm" href="/admin/p/${e(req.params.entity)}">← Back to list</a>
        </div>

        <form class="card" method="post" action="/admin/p/${e(req.params.entity)}/save">
            <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
            ${isNew ? '' : `<input type="hidden" name="_id" value="${e(String(row[idField]))}">`}
            <div class="form-grid">
                ${fields}
            </div>
            <div class="form-actions">
                <button class="btn btn-primary" type="submit">${isNew ? 'Create' : 'Save changes'}</button>
                <a class="btn" href="/admin/p/${e(req.params.entity)}">Cancel</a>
                ${isNew ? '' : `<button class="btn btn-danger" type="submit" formaction="/admin/p/${e(req.params.entity)}/${encodeURIComponent(row[idField])}/delete" data-confirm="Delete this item? This cannot be undone.">Delete</button>`}
            </div>
        </form>`;

    res.send(ctx(req, isNew ? `New ${entity.singular}` : `Edit ${entity.singular}`, req.params.entity, body, { subtitle: `Content · ${entity.label}` }));
}

export function saveEntity(req, res) {
    const entity = getEntity(req.params.entity);
    if (!entity) return res.status(404).send(errorPage(404, 'Not found'));

    const idField = entity.idField || 'id';
    const { values, errors } = normalizePayload(entity, req.body);
    const back = `/admin/p/${req.params.entity}`;

    if (errors.length) {
        return redirect(res, back, { err: errors.slice(0, 3).join(' · ') });
    }

    if (!('status' in values) && entity.fields.some((f) => f.name === 'status')) {
        values.status = 'draft';
    }

    const cols = Object.keys(values);
    try {
        if (req.body._id) {
            const sets = cols.map((c) => `${c} = ?`).join(', ');
            run(`UPDATE ${entity.table} SET ${sets} WHERE ${idField} = ?`, [...cols.map((c) => values[c]), req.body._id]);
            logActivity({ adminId: req.admin.id, action: 'update', entity: entity.table, entityId: req.body._id, detail: values.title || values.label || null, ip: req.ip });
            return redirect(res, back, { ok: `${entity.singular} updated` });
        }
        const placeholders = cols.map(() => '?').join(', ');
        const result = run(`INSERT INTO ${entity.table} (${cols.join(', ')}) VALUES (${placeholders})`, cols.map((c) => values[c]));
        logActivity({ adminId: req.admin.id, action: 'create', entity: entity.table, entityId: result.lastInsertRowid, detail: values.title || values.label || null, ip: req.ip });
        return redirect(res, back, { ok: `${entity.singular} created` });
    } catch (error) {
        return redirect(res, back, { err: `Could not save: ${error.message}` });
    }
}

export function deleteEntity(req, res) {
    const entity = getEntity(req.params.entity);
    if (!entity) return res.status(404).send(errorPage(404, 'Not found'));
    const idField = entity.idField || 'id';

    if (entity.singleton) return redirect(res, `/admin/p/${req.params.entity}`, { err: 'This record cannot be deleted' });

    run(`DELETE FROM ${entity.table} WHERE ${idField} = ?`, [req.params.id]);
    logActivity({ adminId: req.admin.id, action: 'delete', entity: entity.table, entityId: req.params.id, ip: req.ip });
    redirect(res, `/admin/p/${req.params.entity}`, { ok: `${entity.singular} deleted` });
}

export function setEntityStatus(req, res) {
    const entity = getEntity(req.params.entity);
    if (!entity) return res.status(404).send(errorPage(404, 'Not found'));
    const idField = entity.idField || 'id';
    const status = normalizeStatus(req.body.status);

    run(`UPDATE ${entity.table} SET status = ? WHERE ${idField} = ?`, [status, req.params.id]);
    logActivity({ adminId: req.admin.id, action: `status:${status}`, entity: entity.table, entityId: req.params.id, ip: req.ip });
    redirect(res, `/admin/p/${req.params.entity}`, { ok: `Status set to ${status}` });
}

/* ------------------------------------------------------------------ */
/* profile / hero / about                                              */
/* ------------------------------------------------------------------ */

const PROFILE_FIELDS = [
    { name: 'display_name', label: 'Display name', required: true },
    { name: 'first_name', label: 'First name', required: true },
    { name: 'last_name', label: 'Last name', required: true },
    { name: 'title', label: 'Professional title', required: true },
    { name: 'roles', label: 'Hero roles', type: 'list', help: 'One role per line' },
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'location', label: 'Location', required: true },
    { name: 'coordinates', label: 'Coordinates' },
    { name: 'avatar', label: 'Profile image', type: 'image' },
    { name: 'tagline', label: 'Hero tagline', type: 'textarea', required: true },
    { name: 'summary', label: 'About introduction', type: 'textarea', required: true },
];

export function profilePage(req, res) {
    const row = one('SELECT * FROM profile WHERE id = 1');
    const body = `
        ${msg(req)}
        <div class="card-head">
            <div>
                <h2 class="card-title">Profile</h2>
                <p class="card-sub">Identity used across the site, CV, and structured data</p>
            </div>
            <a class="btn btn-sm" href="/?preview=1" target="_blank" rel="noopener">Preview ↗</a>
        </div>
        <form class="card" method="post" action="/admin/profile">
            <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
            <div class="form-grid">
                ${PROFILE_FIELDS.map((f) => fieldControl(f, row[f.name] ?? '')).join('\n                ')}
            </div>
            <div class="form-actions"><button class="btn btn-primary" type="submit">Save profile</button></div>
        </form>`;
    res.send(ctx(req, 'Profile', 'profile', body, { subtitle: 'Identity & contact details' }));
}

export function saveProfile(req, res) {
    const errors = [];
    const values = {};
    for (const f of PROFILE_FIELDS) {
        let value = req.body[f.name];
        if (f.type === 'list') value = String(value || '').split(/[\n,]/).map((s) => s.trim()).filter(Boolean).join('|');
        else if (f.type === 'image') value = String(value || '').trim();
        else value = String(value || '').trim();
        if (f.required && !value) errors.push(`${f.label} is required`);
        if (f.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors.push('Email is invalid');
        values[f.name] = value;
    }
    if (values.avatar && !safeUrl(values.avatar)) errors.push('Profile image must be a valid path or URL');
    if (errors.length) return redirect(res, '/admin/profile', { err: errors.slice(0, 3).join(' · ') });

    const cols = Object.keys(values);
    run(
        `UPDATE profile SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_at = ? WHERE id = 1`,
        [...cols.map((c) => values[c]), new Date().toISOString()],
    );
    logActivity({ adminId: req.admin.id, action: 'update', entity: 'profile', entityId: 1, detail: values.display_name, ip: req.ip });
    redirect(res, '/admin/profile', { ok: 'Profile saved' });
}

const HERO_SETTINGS = [
    { name: 'hero_cta_primary_label', label: 'Primary CTA label' },
    { name: 'hero_cta_primary_href', label: 'Primary CTA link' },
    { name: 'hero_cta_secondary_label', label: 'Secondary CTA label' },
    { name: 'hero_cta_secondary_href', label: 'Secondary CTA link' },
    { name: 'dossier_activity', label: 'Dossier — activity' },
    { name: 'dossier_platforms', label: 'Dossier — platforms' },
    { name: 'summary_focus_title', label: 'Focus label (hero + dossier)' },
    { name: 'summary_focus_heading', label: 'Summary heading' },
    { name: 'hero_eyebrow_suffix', label: 'Eyebrow suffix' },
    { name: 'hero_badge', label: 'Portrait badge' },
    { name: 'hero_portrait_caption', label: 'Portrait caption' },
    { name: 'hero_caption', label: 'Under-portrait caption' },
    { name: 'cv_paper_location', label: 'CV card location label' },
];

export function heroPage(req, res) {
    const profile = one('SELECT * FROM profile WHERE id = 1');
    const settings = getSettings();
    const heroFields = [
        { name: 'first_name', label: 'First name (display line 1)', required: true },
        { name: 'last_name', label: 'Last name (display line 2)', required: true },
        { name: 'title', label: 'Professional title', required: true },
        { name: 'roles', label: 'Roles', type: 'list', help: 'One role per line' },
        { name: 'tagline', label: 'Hero tagline', type: 'textarea', required: true },
        { name: 'avatar', label: 'Profile image', type: 'image' },
        { name: 'location', label: 'Based in' },
        { name: 'coordinates', label: 'Coordinates' },
    ];

    const body = `
        ${msg(req)}
        <div class="card-head">
            <div>
                <h2 class="card-title">Hero section</h2>
                <p class="card-sub">The first screen: name, roles, tagline, CTAs, portrait</p>
            </div>
            <a class="btn btn-sm" href="/?preview=1#hero" target="_blank" rel="noopener">Preview ↗</a>
        </div>
        <form class="card" method="post" action="/admin/hero">
            <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
            <div class="form-grid">
                ${heroFields.map((f) => fieldControl(f, profile[f.name] ?? '')).join('\n                ')}
                ${HERO_SETTINGS.map((f) => fieldControl(f, settings[f.name] ?? '')).join('\n                ')}
            </div>
            <div class="form-actions"><button class="btn btn-primary" type="submit">Save hero</button></div>
        </form>`;
    res.send(ctx(req, 'Hero', 'hero', body, { subtitle: 'Landing section content' }));
}

export function saveHero(req, res) {
    const profileCols = ['first_name', 'last_name', 'title', 'roles', 'tagline', 'avatar', 'location', 'coordinates'];
    const values = {};
    for (const c of profileCols) {
        let v = String(req.body[c] ?? '').trim();
        if (c === 'roles') v = v.split(/[\n,]/).map((s) => s.trim()).filter(Boolean).join('|');
        values[c] = v;
    }
    if (!values.first_name || !values.last_name || !values.title || !values.tagline) {
        return redirect(res, '/admin/hero', { err: 'Name, title, and tagline are required' });
    }
    run(`UPDATE profile SET ${profileCols.map((c) => `${c} = ?`).join(', ')}, updated_at = ? WHERE id = 1`, [...profileCols.map((c) => values[c]), new Date().toISOString()]);
    for (const f of HERO_SETTINGS) setSetting(f.name, String(req.body[f.name] ?? '').slice(0, 500));
    logActivity({ adminId: req.admin.id, action: 'update', entity: 'hero', ip: req.ip });
    redirect(res, '/admin/hero', { ok: 'Hero section saved' });
}

const ABOUT_SETTINGS = [
    { name: 'about_secondary', label: 'Second paragraph', type: 'textarea' },
    { name: 'about_note', label: 'Pull-out note' },
    { name: 'summary_focus_heading', label: 'Summary — focus heading' },
    { name: 'summary_focus_body', label: 'Summary — focus body', type: 'textarea' },
    { name: 'summary_method_title', label: 'Summary — method title' },
    { name: 'summary_method_body', label: 'Summary — method body', type: 'textarea' },
    { name: 'summary_current_title', label: 'Summary — current title' },
    { name: 'summary_current_body', label: 'Summary — current body', type: 'textarea' },
];

export function aboutPage(req, res) {
    const section = one("SELECT * FROM sections WHERE key = 'about'");
    const settings = getSettings();
    const stats = all('SELECT * FROM stats ORDER BY sort');

    const body = `
        ${msg(req)}
        <div class="card-head">
            <div>
                <h2 class="card-title">About section</h2>
                <p class="card-sub">Heading, introduction, summary band, and headline statistics</p>
            </div>
        </div>

        <form class="card" method="post" action="/admin/about">
            <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
            <div class="form-grid">
                ${fieldControl({ name: 'nav_label', label: 'Navigation label', required: true }, section.nav_label)}
                ${fieldControl({ name: 'eyebrow', label: 'Eyebrow', required: true }, section.eyebrow)}
                ${fieldControl({ name: 'title', label: 'Section heading', required: true }, section.title)}
                ${fieldControl({ name: 'lead', label: 'Intro paragraph', type: 'textarea', required: true }, section.lead)}
                ${fieldControl({ name: 'about_intro', label: 'Opening paragraph', type: 'textarea' }, one('SELECT summary FROM profile WHERE id = 1').summary)}
                ${ABOUT_SETTINGS.map((f) => fieldControl(f, settings[f.name] ?? '')).join('\n                ')}
            </div>
            <div class="form-actions"><button class="btn btn-primary" type="submit">Save about</button></div>
        </form>

        <section class="card" style="margin-top:20px">
            <div class="card-head">
                <div>
                    <h2 class="card-title">Headline statistics</h2>
                    <p class="card-sub">Displayed under the about copy</p>
                </div>
                <a class="btn btn-sm" href="/admin/p/stats">Manage rows</a>
            </div>
            <div class="table-wrap">
                <table class="data">
                    <thead><tr><th>Label</th><th>Value</th><th>Order</th></tr></thead>
                    <tbody>
                        ${stats.map((s) => `<tr><td>${e(s.label)}</td><td>${e(s.value)}</td><td class="cell-sub">${e(String(s.sort))}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </section>`;

    res.send(ctx(req, 'About', 'about', body, { subtitle: 'Section copy & summary' }));
}

export function saveAbout(req, res) {
    run('UPDATE sections SET nav_label = ?, eyebrow = ?, title = ?, lead = ? WHERE key = ?', [
        String(req.body.nav_label || '').slice(0, 80),
        String(req.body.eyebrow || '').slice(0, 80),
        String(req.body.title || '').slice(0, 160),
        String(req.body.lead || '').slice(0, 600),
        'about',
    ]);
    if (String(req.body.about_intro || '').trim()) {
        run('UPDATE profile SET summary = ?, updated_at = ? WHERE id = 1', [String(req.body.about_intro).trim().slice(0, 3000), new Date().toISOString()]);
    }
    for (const f of ABOUT_SETTINGS) setSetting(f.name, String(req.body[f.name] ?? '').slice(0, 2000));
    logActivity({ adminId: req.admin.id, action: 'update', entity: 'about', ip: req.ip });
    redirect(res, '/admin/about', { ok: 'About section saved' });
}

/* ------------------------------------------------------------------ */
/* CV                                                                  */
/* ------------------------------------------------------------------ */

export function cvPage(req, res) {
    const files = all('SELECT * FROM cvs ORDER BY id DESC');
    const active = files.find((f) => f.is_active);

    const body = `
        ${msg(req)}
        <div class="grid grid-2">
            <section class="card">
                <div class="card-head">
                    <div>
                        <h2 class="card-title">Upload CV</h2>
                        <p class="card-sub">PDF only · up to ${(config.maxPdfBytes / 1024 / 1024).toFixed(0)} MB · validated by content, not extension</p>
                    </div>
                </div>
                <form method="post" action="/admin/cv/upload" enctype="multipart/form-data">
                    <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                    <div class="field">
                        <label for="cvfile">PDF file</label>
                        <input id="cvfile" name="file" type="file" accept="application/pdf,.pdf" required>
                    </div>
                    <div class="form-actions">
                        <button class="btn btn-primary" type="submit">Upload &amp; activate</button>
                    </div>
                </form>
            </section>

            <section class="card">
                <div class="card-head">
                    <div>
                        <h2 class="card-title">Active download</h2>
                        <p class="card-sub">Used by every “Download CV” button</p>
                    </div>
                </div>
                ${active ? `<div class="cv-row">
                    <div>
                        <div class="cell-main">${e(active.original_name)}</div>
                        <div class="cell-sub">${(active.size / 1024).toFixed(0)} KB · uploaded ${e(new Date(active.uploaded_at).toLocaleDateString())}</div>
                    </div>
                    <div class="cell-actions">
                        <a class="btn btn-sm" href="/uploads/${e(active.path)}" target="_blank" rel="noopener">Preview ↗</a>
                        <a class="btn btn-sm" href="/uploads/${e(active.path)}" download>Download</a>
                    </div>
                </div>` : `<div class="empty">No uploaded CV yet — the bundled <code>Rony-Ahmed-CV.pdf</code> is served as a fallback.</div>`}
            </section>
        </div>

        <section class="card" style="margin-top:20px">
            <div class="card-head">
                <div>
                    <h2 class="card-title">CV history</h2>
                    <p class="card-sub">${files.length} file${files.length === 1 ? '' : 's'}</p>
                </div>
            </div>
            ${files.length ? `<div class="table-wrap">
                <table class="data">
                    <thead><tr><th>File</th><th>Size</th><th>Uploaded</th><th>State</th><th style="text-align:right">Actions</th></tr></thead>
                    <tbody>
                        ${files.map((f) => `<tr>
                            <td><div class="cell-main">${e(f.original_name)}</div><div class="cell-sub">${e(f.path)}</div></td>
                            <td class="cell-sub">${(f.size / 1024).toFixed(0)} KB</td>
                            <td class="cell-sub">${e(new Date(f.uploaded_at).toLocaleString())}</td>
                            <td>${f.is_active ? '<span class="badge badge-published">active</span>' : '<span class="badge badge-neutral">archived</span>'}</td>
                            <td>
                                <div class="cell-actions" style="justify-content:flex-end">
                                    <a class="btn btn-sm" href="/uploads/${e(f.path)}" target="_blank" rel="noopener">Preview</a>
                                    ${f.is_active ? '' : `<form method="post" action="/admin/cv/${f.id}/activate"><input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}"><button class="btn btn-sm" type="submit">Activate</button></form>`}
                                    <form method="post" action="/admin/cv/${f.id}/delete" data-confirm="Delete this CV file?">
                                        <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                                        <button class="btn btn-sm btn-danger" type="submit">Delete</button>
                                    </form>
                                </div>
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>` : '<div class="empty">No CV files uploaded.</div>'}
        </section>

        <section class="card" style="margin-top:20px">
            <div class="card-head">
                <div>
                    <h2 class="card-title">CV page</h2>
                    <p class="card-sub">The online CV is a fixed, print-tuned layout — its download button always points at the active PDF above</p>
                </div>
                <a class="btn btn-sm" href="/cv.html?preview=1" target="_blank" rel="noopener">Open CV page ↗</a>
            </div>
            <p class="card-sub">Uploading a new PDF updates every “Download CV” link on the site. Edits to the CV page wording are made in <code>cv.html</code>.</p>
        </section>`;

    res.send(ctx(req, 'CV / Resume', 'cv', body, { subtitle: 'Downloadable PDF & online CV' }));
}

/* ------------------------------------------------------------------ */
/* media                                                               */
/* ------------------------------------------------------------------ */

export function mediaPage(req, res) {
    const media = all('SELECT * FROM media ORDER BY id DESC LIMIT 200');
    const body = `
        ${msg(req)}
        <div class="card-head">
            <div>
                <h2 class="card-title">Media library</h2>
                <p class="card-sub">${media.length} file${media.length === 1 ? '' : 's'} · images only, ${(config.maxImageBytes / 1024 / 1024).toFixed(0)} MB max</p>
            </div>
        </div>

        <section class="card" style="margin-bottom:20px">
            <form method="post" action="/admin/media/upload" enctype="multipart/form-data" style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end">
                <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                <div class="field" style="flex:1;min-width:220px">
                    <label for="mediafile">Upload image</label>
                    <input id="mediafile" name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required>
                </div>
                <button class="btn btn-primary" type="submit">Upload</button>
            </form>
        </section>

        ${media.length ? `<div class="media-grid">
            ${media.map((m) => `<div class="media-item">
                <div class="media-thumb">${m.kind === 'cv' ? '<span>PDF</span>' : `<img src="/uploads/${e(m.path)}" alt="${e(m.original_name)}" loading="lazy">`}</div>
                <div class="media-meta">
                    <strong title="${e(m.original_name)}">${e(m.original_name)}</strong>
                    ${(m.size / 1024).toFixed(0)} KB · ${e(m.kind)}
                </div>
                <div class="media-actions">
                    <a class="btn btn-sm" href="/uploads/${e(m.path)}" target="_blank" rel="noopener">View</a>
                    <button class="btn btn-sm" type="button" data-copy-text="/uploads/${e(m.path)}">Copy URL</button>
                    <form method="post" action="/admin/media/${m.id}/delete" data-confirm="Delete this file? Content using it will lose the image.">
                        <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                        <button class="btn btn-sm btn-danger" type="submit">Delete</button>
                    </form>
                </div>
            </div>`).join('\n            ')}
        </div>` : '<div class="empty">No media yet. Upload an image to use in the hero, projects, certifications, or Hall of Fame.</div>'}`;

    res.send(ctx(req, 'Media Library', 'media', body, { subtitle: 'Images & uploaded files' }));
}

/* ------------------------------------------------------------------ */
/* contact & socials                                                   */
/* ------------------------------------------------------------------ */

export function contactPage(req, res) {
    const profile = one('SELECT * FROM profile WHERE id = 1');
    const socials = all('SELECT * FROM social_links ORDER BY sort');
    const body = `
        ${msg(req)}
        <section class="card" style="margin-bottom:20px">
            <div class="card-head">
                <div>
                    <h2 class="card-title">Contact details</h2>
                    <p class="card-sub">Shown in the contact section and CV header</p>
                </div>
            </div>
            <form method="post" action="/admin/contact/email">
                <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                <div class="form-grid">
                    ${fieldControl({ name: 'email', label: 'Email', type: 'email', required: true }, profile.email)}
                    ${fieldControl({ name: 'location', label: 'Location', required: true }, profile.location)}
                </div>
                <div class="form-actions"><button class="btn btn-primary" type="submit">Save contact details</button></div>
            </form>
        </section>

        <div class="card-head">
            <div>
                <h2 class="card-title">Social &amp; platform links</h2>
                <p class="card-sub">${socials.length} link${socials.length === 1 ? '' : 's'}</p>
            </div>
            <a class="btn btn-primary btn-sm" href="/admin/p/socials/new">Add link</a>
        </div>

        ${socials.length ? `<div class="table-wrap">
            <table class="data">
                <thead><tr><th>Label</th><th>Value</th><th>Group</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead>
                <tbody>
                    ${socials.map((s) => `<tr>
                        <td class="cell-main">${e(s.label)}</td>
                        <td><div class="cell-sub">${e(s.value || '')}</div><a class="cell-sub" href="${e(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">${e(s.url)}</a></td>
                        <td class="cell-sub">${e(s.group_name)}</td>
                        <td>${statusBadge(s.status || 'published')}</td>
                        <td><div class="cell-actions" style="justify-content:flex-end">
                            <a class="btn btn-sm" href="/admin/p/socials/${s.id}">Edit</a>
                            <form method="post" action="/admin/p/socials/${s.id}/delete" data-confirm="Delete this link?">
                                <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                                <button class="btn btn-sm btn-danger" type="submit">Delete</button>
                            </form>
                        </div></td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>` : '<div class="empty">No social links yet.</div>'}`;

    res.send(ctx(req, 'Contact & Social', 'contact', body, { subtitle: 'Contact routes & external profiles' }));
}

export function saveContactEmail(req, res) {
    const email = String(req.body.email || '').trim();
    const location = String(req.body.location || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !location) {
        return redirect(res, '/admin/contact', { err: 'A valid email and location are required' });
    }
    run('UPDATE profile SET email = ?, location = ?, updated_at = ? WHERE id = 1', [email, location, new Date().toISOString()]);
    logActivity({ adminId: req.admin.id, action: 'update', entity: 'contact', detail: email, ip: req.ip });
    redirect(res, '/admin/contact', { ok: 'Contact details saved' });
}

/* ------------------------------------------------------------------ */
/* settings                                                            */
/* ------------------------------------------------------------------ */

const SETTINGS_FIELDS = [
    { name: 'meta_title', label: 'SEO title', wide: true },
    { name: 'meta_description', label: 'SEO description', type: 'textarea' },
    { name: 'meta_keywords', label: 'SEO keywords', type: 'textarea' },
    { name: 'site_visible', label: 'Public visibility', type: 'select', options: ['1', '0'], help: '0 hides the public site (503 maintenance page)' },
    { name: 'cv_updated', label: 'CV updated label' },
    { name: 'footer_note', label: 'Footer note' },
    { name: 'contact_lead', label: 'Contact intro', type: 'textarea' },
    { name: 'contact_note', label: 'Contact note' },
    { name: 'certifications_note', label: 'Certifications note', type: 'textarea' },
    { name: 'education_note', label: 'Education note' },
    { name: 'platform_note', label: 'Platforms note', type: 'textarea' },
    { name: 'research_method', label: 'Research method note', type: 'textarea' },
    { name: 'disclosure_note', label: 'Disclosure note', type: 'textarea' },
    { name: 'hall_note', label: 'Hall of Fame note', type: 'textarea' },
    { name: 'ctf_note', label: 'CTF note', type: 'textarea' },
];

export function settingsPage(req, res) {
    const settings = getSettings();
    const sections = all('SELECT * FROM sections ORDER BY sort');
    const body = `
        ${msg(req)}
        <section class="card" style="margin-bottom:20px">
            <div class="card-head">
                <div>
                    <h2 class="card-title">Website metadata &amp; SEO</h2>
                    <p class="card-sub">Drives &lt;title&gt;, meta description, and social cards</p>
                </div>
            </div>
            <form method="post" action="/admin/settings">
                <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                <div class="form-grid">
                    ${SETTINGS_FIELDS.map((f) => fieldControl(f, settings[f.name] ?? '')).join('\n                    ')}
                </div>
                <div class="form-actions"><button class="btn btn-primary" type="submit">Save settings</button></div>
            </form>
        </section>

        <section class="card" style="margin-bottom:20px">
            <div class="card-head">
                <div>
                    <h2 class="card-title">Section headings</h2>
                    <p class="card-sub">Navigation labels and section intros</p>
                </div>
                <a class="btn btn-sm" href="/admin/p/sections">Edit all</a>
            </div>
            <div class="table-wrap">
                <table class="data">
                    <thead><tr><th>Section</th><th>Heading</th><th>Status</th><th style="text-align:right">Action</th></tr></thead>
                    <tbody>
                        ${sections.map((s) => `<tr>
                            <td class="cell-main">${e(s.nav_label)}</td>
                            <td class="cell-sub">${e(s.title)}</td>
                            <td>${statusBadge(s.status || 'published')}</td>
                            <td style="text-align:right"><a class="btn btn-sm" href="/admin/p/sections/${encodeURIComponent(s.key)}">Edit</a></td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </section>

        <section class="card">
            <div class="card-head">
                <div>
                    <h2 class="card-title">Change password</h2>
                    <p class="card-sub">scrypt-hashed · other sessions are revoked on change</p>
                </div>
            </div>
            <form method="post" action="/admin/password">
                <input type="hidden" name="_csrf" value="${e(req.session?.csrf_token || '')}">
                <div class="form-grid">
                    ${fieldControl({ name: 'current', label: 'Current password' }, '')}
                    ${fieldControl({ name: 'next', label: 'New password (min 10 chars)' }, '')}
                    ${fieldControl({ name: 'confirm', label: 'Confirm new password' }, '')}
                </div>
                <div class="form-actions"><button class="btn btn-primary" type="submit">Update password</button></div>
            </form>
        </section>`;

    res.send(ctx(req, 'Settings', 'settings', body, { subtitle: 'Metadata, visibility & security' }));
}

export function saveSettings(req, res) {
    for (const f of SETTINGS_FIELDS) {
        if (req.body[f.name] === undefined) continue;
        setSetting(f.name, String(req.body[f.name]).slice(0, 4000));
    }
    logActivity({ adminId: req.admin.id, action: 'update', entity: 'settings', ip: req.ip });
    redirect(res, '/admin/settings', { ok: 'Settings saved' });
}

/* ------------------------------------------------------------------ */
/* activity logs                                                       */
/* ------------------------------------------------------------------ */

export function activityPage(req, res) {
    const page = Math.max(1, Number(req.query.page || 1));
    const perPage = 50;
    const total = count('activity_logs');
    const rows = all(
        `SELECT a.*, u.email AS admin_email FROM activity_logs a
         LEFT JOIN admin_users u ON u.id = a.admin_id
         ORDER BY a.id DESC LIMIT ? OFFSET ?`,
        [perPage, (page - 1) * perPage],
    );
    const pages = Math.max(1, Math.ceil(total / perPage));

    const body = `
        <div class="card-head">
            <div>
                <h2 class="card-title">Activity logs</h2>
                <p class="card-sub">${total} recorded action${total === 1 ? '' : 's'} · newest first</p>
            </div>
        </div>
        ${rows.length ? `<div class="table-wrap">
            <table class="data">
                <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Entity</th><th>Detail</th><th>IP</th></tr></thead>
                <tbody>
                    ${rows.map((a) => `<tr>
                        <td class="cell-sub" style="white-space:nowrap">${e(new Date(a.created_at).toLocaleString())}</td>
                        <td class="cell-sub">${e(a.admin_email || 'system')}</td>
                        <td class="cell-main">${e(a.action)}</td>
                        <td class="cell-sub">${e(a.entity || '—')}${a.entity_id ? ` #${e(a.entity_id)}` : ''}</td>
                        <td class="cell-sub">${e(a.detail || '')}</td>
                        <td class="cell-sub">${e(a.ip || '')}</td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
        <div class="form-actions">
            ${page > 1 ? `<a class="btn btn-sm" href="/admin/activity?page=${page - 1}">← Newer</a>` : ''}
            <span class="field-hint">Page ${page} of ${pages}</span>
            ${page < pages ? `<a class="btn btn-sm" href="/admin/activity?page=${page + 1}">Older →</a>` : ''}
        </div>` : '<div class="empty">No activity logged yet.</div>'}`;

    res.send(ctx(req, 'Activity Logs', 'activity', body, { subtitle: 'Audit trail' }));
}

/* ------------------------------------------------------------------ */
/* preview (admin only)                                                */
/* ------------------------------------------------------------------ */

export function notFound(req, res) {
    res.status(404).send(errorPage(404, 'Page not found'));
}

/** Redirect back to a page with a user-facing error message. */
export function redirectWithError(res, path, message) {
    const params = new URLSearchParams({ err: String(message || 'Upload failed').slice(0, 300) });
    res.redirect(`${path}?${params.toString()}`);
}
