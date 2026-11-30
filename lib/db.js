import * as sqlite from 'node:sqlite';
import { paths, nowIso } from './config.js';
import { seedDatabase } from './seed.js';

// Node 22/24 export `DatabaseSync`; Node 25+ renamed it to `Database`
// (`DatabaseSync` remains as a deprecated alias there).
const Database = sqlite.Database || sqlite.DatabaseSync;

let db;

export function getDb() {
    if (!db) {
        // `node:sqlite` is flag-free from Node 22.13 / 23.4 onward.
        db = new Database(paths.db);
        db.exec('PRAGMA journal_mode = WAL;');
        db.exec('PRAGMA foreign_keys = ON;');
        migrate(db);
    }
    return db;
}

/**
 * Schema version 1 — the CMS baseline.
 * Add new versions by appending a string to this array; never edit a shipped one.
 */
const MIGRATIONS = [
    `
    CREATE TABLE admin_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_login_at TEXT
    );

    CREATE TABLE sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        csrf_token TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        ip TEXT,
        user_agent TEXT,
        revoked_at TEXT
    );
    CREATE INDEX idx_sessions_admin ON sessions(admin_id);

    CREATE TABLE login_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT,
        ip TEXT NOT NULL,
        success INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
    );
    CREATE INDEX idx_login_attempts ON login_attempts(ip, created_at);

    CREATE TABLE activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        entity TEXT,
        entity_id TEXT,
        detail TEXT,
        ip TEXT,
        created_at TEXT NOT NULL
    );
    CREATE INDEX idx_activity_created ON activity_logs(created_at);

    CREATE TABLE profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        display_name TEXT NOT NULL,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        title TEXT NOT NULL,
        roles TEXT NOT NULL,
        tagline TEXT NOT NULL,
        location TEXT NOT NULL,
        coordinates TEXT NOT NULL,
        email TEXT NOT NULL,
        summary TEXT NOT NULL,
        avatar TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );

    CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    );

    CREATE TABLE sections (
        key TEXT PRIMARY KEY,
        nav_label TEXT NOT NULL,
        eyebrow TEXT NOT NULL,
        title TEXT NOT NULL,
        accent TEXT NOT NULL DEFAULT '',
        lead TEXT NOT NULL,
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE skills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT NOT NULL,
        items TEXT NOT NULL,
        wide INTEGER NOT NULL DEFAULT 0,
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE experience (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date_range TEXT NOT NULL,
        title TEXT NOT NULL,
        role TEXT NOT NULL,
        description TEXT NOT NULL,
        tags TEXT NOT NULL,
        links TEXT NOT NULL DEFAULT '',
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kicker TEXT NOT NULL,
        badge TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        features TEXT NOT NULL,
        tech TEXT NOT NULL,
        links TEXT NOT NULL,
        image TEXT,
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE cvs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        original_name TEXT NOT NULL,
        path TEXT NOT NULL,
        size INTEGER NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 0,
        uploaded_at TEXT NOT NULL
    );

    CREATE TABLE vulnerabilities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cve_id TEXT NOT NULL,
        title TEXT NOT NULL,
        product TEXT NOT NULL,
        affected TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL,
        severity_label TEXT NOT NULL,
        severity_class TEXT NOT NULL DEFAULT 'medium',
        severity_detail TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL,
        disclosure_date TEXT NOT NULL,
        cna TEXT NOT NULL,
        links TEXT NOT NULL DEFAULT '',
        wide INTEGER NOT NULL DEFAULT 0,
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE bug_bounty (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        organization TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        entry_date TEXT NOT NULL,
        scope TEXT NOT NULL,
        recognition TEXT NOT NULL,
        seal TEXT NOT NULL,
        status_label TEXT NOT NULL,
        links TEXT NOT NULL DEFAULT '',
        wide INTEGER NOT NULL DEFAULT 0,
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE hall_of_fame (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        organization TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        entry_date TEXT NOT NULL,
        meta_org TEXT NOT NULL DEFAULT '',
        meta_recognition TEXT NOT NULL DEFAULT '',
        record TEXT NOT NULL,
        recognition TEXT NOT NULL,
        links TEXT NOT NULL DEFAULT '',
        image TEXT,
        wide INTEGER NOT NULL DEFAULT 0,
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE ctf (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        rank TEXT NOT NULL,
        badge TEXT NOT NULL,
        title TEXT NOT NULL,
        platform TEXT NOT NULL,
        description TEXT NOT NULL,
        meta TEXT NOT NULL,
        link_label TEXT,
        link_url TEXT,
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE certifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cert_type TEXT NOT NULL,
        title TEXT NOT NULL,
        issuer TEXT,
        image TEXT,
        credential_url TEXT,
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE education (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        institution TEXT NOT NULL,
        qualification TEXT NOT NULL,
        edu_type TEXT NOT NULL,
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE social_links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        label TEXT NOT NULL,
        value TEXT NOT NULL,
        url TEXT NOT NULL,
        group_name TEXT NOT NULL DEFAULT 'social',
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE platforms (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        label TEXT NOT NULL,
        badge TEXT NOT NULL DEFAULT 'Public profile',
        description TEXT NOT NULL,
        stats TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL,
        link_label TEXT NOT NULL DEFAULT 'View profile ↗',
        sort INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE media (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        original_name TEXT NOT NULL,
        path TEXT NOT NULL,
        mime TEXT NOT NULL,
        kind TEXT NOT NULL,
        size INTEGER NOT NULL,
        created_at TEXT NOT NULL
    );

    CREATE TABLE stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        label TEXT NOT NULL,
        value TEXT NOT NULL,
        sort INTEGER NOT NULL DEFAULT 0
    );
    `,
];

function migrate(database) {
    const version = Number(database.prepare('PRAGMA user_version').get().user_version || 0);
    for (let i = version; i < MIGRATIONS.length; i += 1) {
        database.exec('BEGIN');
        try {
            database.exec(MIGRATIONS[i]);
            database.exec(`PRAGMA user_version = ${i + 1}`);
            database.exec('COMMIT');
        } catch (error) {
            database.exec('ROLLBACK');
            throw error;
        }
    }

    const count = Number(database.prepare('SELECT COUNT(*) AS c FROM profile').get().c);
    if (count === 0) seedDatabase(database);
}

/* ---------------- generic helpers ---------------- */

export function all(sql, params = []) {
    return getDb().prepare(sql).all(...params);
}

export function one(sql, params = []) {
    return getDb().prepare(sql).get(...params) ?? null;
}

export function run(sql, params = []) {
    return getDb().prepare(sql).run(...params);
}

export function transaction(fn) {
    const database = getDb();
    database.exec('BEGIN');
    try {
        const result = fn(database);
        database.exec('COMMIT');
        return result;
    } catch (error) {
        database.exec('ROLLBACK');
        throw error;
    }
}

export function logActivity({ adminId = null, action, entity = null, entityId = null, detail = null, ip = null }) {
    run(
        `INSERT INTO activity_logs (admin_id, action, entity, entity_id, detail, ip, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [adminId, action, entity, entityId === null ? null : String(entityId), detail, ip, nowIso()],
    );
}

export function getSettings() {
    const rows = all('SELECT key, value FROM settings');
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export function setSetting(key, value) {
    run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [String(key), String(value)]);
}
