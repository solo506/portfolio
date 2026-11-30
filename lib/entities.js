import { splitList, safeUrl, sanitizeText, normalizeStatus } from './security.js';

const S = (name, label, extra = {}) => ({ name, label, type: 'text', ...extra });

/**
 * Declarative entity registry.
 * Column names here are the only columns the CRUD API will ever touch.
 */
export const ENTITIES = {
    profile: {
        table: 'profile',
        label: 'Profile',
        singular: 'Profile',
        singleton: true,
        order: 'id',
        fields: [
            S('display_name', 'Display name', { required: true }),
            S('first_name', 'First name', { required: true }),
            S('last_name', 'Last name', { required: true }),
            S('title', 'Professional title', { required: true }),
            S('roles', 'Hero roles', { type: 'list', help: 'One role per line' }),
            S('tagline', 'Hero tagline', { type: 'textarea', required: true }),
            S('location', 'Location', { required: true }),
            S('coordinates', 'Coordinates'),
            S('email', 'Email', { type: 'email', required: true }),
            S('summary', 'About introduction', { type: 'textarea', required: true }),
            S('avatar', 'Profile image', { type: 'image' }),
        ],
    },
    sections: {
        table: 'sections',
        label: 'Section headings',
        singular: 'Section',
        order: 'sort, key',
        idField: 'key',
        fields: [
            S('key', 'Key', { readonly: true }),
            S('nav_label', 'Navigation label', { required: true }),
            S('eyebrow', 'Eyebrow', { required: true }),
            S('title', 'Heading', { required: true }),
            S('accent', 'Accent words', { help: 'Trailing words coloured emerald' }),
            S('lead', 'Intro paragraph', { type: 'textarea', required: true }),
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    stats: {
        table: 'stats',
        label: 'About statistics',
        singular: 'Statistic',
        order: 'sort',
        fields: [
            S('label', 'Label', { required: true }),
            S('value', 'Value', { required: true }),
            S('sort', 'Order', { type: 'number' }),
        ],
    },
    skills: {
        table: 'skills',
        label: 'Skills',
        singular: 'Skill group',
        order: 'sort',
        fields: [
            S('category', 'Category', { required: true }),
            S('items', 'Skills', { type: 'list', help: 'One skill per line' }),
            { name: 'wide', label: 'Full width', type: 'checkbox' },
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    experience: {
        table: 'experience',
        label: 'Experience',
        singular: 'Experience',
        order: 'sort',
        fields: [
            S('date_range', 'Date range', { required: true, placeholder: '2026 — Present' }),
            S('title', 'Organisation / role title', { required: true }),
            S('role', 'Role', { required: true }),
            S('description', 'Description', { type: 'textarea', required: true }),
            S('tags', 'Tags', { type: 'list' }),
            S('links', 'Links', { type: 'links', help: 'Label ↗|URL — one per line' }),
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    projects: {
        table: 'projects',
        label: 'Projects',
        singular: 'Project',
        order: 'sort',
        fields: [
            S('kicker', 'Kicker', { required: true }),
            S('badge', 'Status badge', { required: true }),
            S('title', 'Title', { required: true }),
            S('description', 'Description', { type: 'textarea', required: true }),
            S('features', 'Highlights', { type: 'list' }),
            S('tech', 'Technologies', { type: 'list' }),
            S('links', 'Links', { type: 'links', help: 'Label ↗|URL — one per line' }),
            S('image', 'Project image', { type: 'image' }),
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    vulnerabilities: {
        table: 'vulnerabilities',
        label: 'CVE & Research',
        singular: 'Vulnerability',
        order: 'sort',
        fields: [
            S('cve_id', 'CVE ID', { required: true, placeholder: 'CVE-2026-00000' }),
            S('title', 'Title', { required: true }),
            S('product', 'Product'),
            S('affected', 'Affected versions'),
            S('subtitle', 'Sub-line', { help: 'Affected · file · category' }),
            S('category', 'Category / CWE'),
            S('severity_label', 'Severity label', { placeholder: 'Medium · 5.3' }),
            { name: 'severity_class', label: 'Severity colour', type: 'select', options: ['medium', 'high', 'critical', 'low'] },
            S('severity_detail', 'Severity detail', { placeholder: 'Medium · CVSS 3.1 5.3 / CVSS 4.0 6.9 base' }),
            S('summary', 'Technical description', { type: 'textarea', required: true }),
            S('disclosure_date', 'Disclosure date', { type: 'date' }),
            S('cna', 'CNA'),
            S('links', 'Links', { type: 'links', help: 'Label ↗|URL — one per line' }),
            { name: 'wide', label: 'Full width', type: 'checkbox' },
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    'bug-bounty': {
        table: 'bug_bounty',
        label: 'Bug Bounty',
        singular: 'Bug bounty entry',
        order: 'sort',
        fields: [
            S('organization', 'Organisation', { required: true }),
            S('title', 'Title', { required: true }),
            S('category', 'Vulnerability category'),
            S('description', 'Description', { type: 'textarea', required: true }),
            S('entry_date', 'Date', { type: 'date' }),
            S('scope', 'Scope'),
            S('recognition', 'Recognition'),
            S('seal', 'Seal number', { placeholder: '01' }),
            S('status_label', 'Status label', { placeholder: 'Public CVE' }),
            S('links', 'Links', { type: 'links', help: 'Label ↗|URL — one per line' }),
            { name: 'wide', label: 'Full width', type: 'checkbox' },
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    'hall-of-fame': {
        table: 'hall_of_fame',
        label: 'Hall of Fame',
        singular: 'Hall of Fame entry',
        order: 'sort',
        fields: [
            S('organization', 'Organisation', { required: true }),
            S('title', 'Title', { required: true }),
            S('description', 'Description', { type: 'textarea', required: true }),
            S('entry_date', 'Date', { type: 'date' }),
            S('meta_org', 'Meta — organisation', { help: 'As shown in the record list' }),
            S('meta_recognition', 'Meta — recognition'),
            S('record', 'Record label'),
            S('recognition', 'Badge label'),
            S('links', 'Links', { type: 'links', help: 'Label ↗|URL — one per line' }),
            S('image', 'Recognition image', { type: 'image' }),
            { name: 'wide', label: 'Full width', type: 'checkbox' },
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    ctf: {
        table: 'ctf',
        label: 'CTF',
        singular: 'CTF achievement',
        order: 'sort',
        fields: [
            S('rank', 'Rank', { required: true }),
            S('badge', 'Badge', { required: true }),
            S('title', 'Competition', { required: true }),
            S('platform', 'Platform'),
            S('description', 'Description', { type: 'textarea', required: true }),
            S('meta', 'Detail rows', { type: 'pairs', help: 'Label: value — one per line' }),
            S('link_label', 'Link label'),
            S('link_url', 'Link URL', { type: 'url' }),
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    certifications: {
        table: 'certifications',
        label: 'Certifications',
        singular: 'Certification',
        order: 'sort',
        fields: [
            S('cert_type', 'Type', { required: true }),
            S('title', 'Title', { required: true }),
            S('issuer', 'Issuer'),
            S('image', 'Certificate image', { type: 'image' }),
            S('credential_url', 'Credential URL', { type: 'url' }),
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    education: {
        table: 'education',
        label: 'Education',
        singular: 'Education entry',
        order: 'sort',
        fields: [
            S('institution', 'Institution', { required: true }),
            S('qualification', 'Qualification', { required: true }),
            S('edu_type', 'Type'),
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    socials: {
        table: 'social_links',
        label: 'Contact & Social',
        singular: 'Social link',
        order: 'sort',
        fields: [
            S('label', 'Label', { required: true }),
            S('value', 'Display value'),
            S('url', 'URL', { type: 'url', required: true }),
            { name: 'group_name', label: 'Group', type: 'select', options: ['social', 'contact'] },
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
    platforms: {
        table: 'platforms',
        label: 'Platforms',
        singular: 'Platform card',
        order: 'sort',
        fields: [
            S('label', 'Platform', { required: true }),
            S('badge', 'Badge', { placeholder: 'Public profile' }),
            S('description', 'Description', { type: 'textarea', required: true }),
            S('stats', 'Detail chips', { type: 'list', help: 'One chip per line' }),
            S('url', 'Profile URL', { type: 'url', required: true }),
            S('link_label', 'Link label', { placeholder: 'View profile ↗' }),
            S('sort', 'Order', { type: 'number' }),
            { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'unpublished'] },
        ],
    },
};

export function getEntity(key) {
    return ENTITIES[key] || null;
}

/** Coerce and validate an incoming payload against the entity's field list. */
export function normalizePayload(entity, body) {
    const out = {};
    const errors = [];

    for (const field of entity.fields) {
        if (field.readonly) continue;
        let value = body?.[field.name];

        switch (field.type) {
            case 'number':
                value = value === '' || value === null || value === undefined ? 0 : Number(value);
                if (!Number.isFinite(value)) { errors.push(`${field.label} must be a number`); value = 0; }
                else value = Math.trunc(value);
                break;
            case 'checkbox':
                value = value === true || value === 'true' || value === 'on' || value === 1 || value === '1' ? 1 : 0;
                break;
            case 'select':
                if (!field.options.includes(value)) value = field.options[0];
                break;
            case 'list':
                value = splitList(value).join('|');
                break;
            case 'links': {
                const lines = String(value ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
                const out2 = [];
                for (const line of lines.slice(0, 40)) {
                    const [label, ...rest] = line.split('|');
                    const url = rest.join('|').trim();
                    if (!label || !url) { errors.push(`${field.label}: "${line.slice(0, 40)}" needs "Label | URL"`); continue; }
                    const safe = safeUrl(url);
                    if (!safe) { errors.push(`${field.label}: invalid URL "${url.slice(0, 60)}"`); continue; }
                    out2.push(`${label.trim().slice(0, 80)}|${safe}`);
                }
                value = out2.join('\n');
                break;
            }
            case 'pairs': {
                const lines = String(value ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
                const out2 = [];
                for (const line of lines.slice(0, 20)) {
                    const idx = line.indexOf(':');
                    if (idx < 1) { errors.push(`${field.label}: "${line.slice(0, 40)}" needs "Label: value"`); continue; }
                    out2.push(`${line.slice(0, idx).trim().slice(0, 60)}:${line.slice(idx + 1).trim().slice(0, 200)}`);
                }
                value = out2.join('|');
                break;
            }
            case 'image':
                value = value ? safeUrl(value) : '';
                break;
            case 'url':
                value = value ? safeUrl(value) : '';
                if (String(body?.[field.name] || '').trim() && !value) errors.push(`${field.label} must be a valid http(s) URL`);
                if (!value) value = null;
                break;
            case 'email': {
                value = sanitizeText(value, 254);
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors.push(`${field.label} is not a valid email`);
                break;
            }
            case 'date':
                value = sanitizeText(value, 40);
                if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) errors.push(`${field.label} must be YYYY-MM-DD`);
                break;
            case 'textarea':
                value = sanitizeText(value, 8000);
                break;
            default:
                value = sanitizeText(value, 500);
        }

        if (field.required && (value === '' || value === null || value === undefined)) {
            errors.push(`${field.label} is required`);
        }
        out[field.name] = value;
    }

    return { values: out, errors };
}

export function columnsFor(entity) {
    return entity.fields.filter((f) => !f.readonly).map((f) => f.name);
}
