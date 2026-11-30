#!/usr/bin/env node
/**
 * Create or reset the admin account.
 *
 * Usage:
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='long-random-password' npm run admin:create
 *
 * Values come from .env or the process environment. Nothing is ever hardcoded.
 */
import { config } from '../lib/config.js';
import { getDb, one, run } from '../lib/db.js';
import { hashPassword } from '../lib/security.js';

getDb();

const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const name = String(process.env.ADMIN_NAME || 'Administrator').trim().slice(0, 120);
const password = String(process.env.ADMIN_PASSWORD || '');

const problems = [];
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push('ADMIN_EMAIL must be a valid email address.');
if (password.length < 10) problems.push('ADMIN_PASSWORD must be at least 10 characters.');
if (password === 'replace-with-a-long-random-password') problems.push('ADMIN_PASSWORD is still the example value from .env.example.');

if (problems.length) {
    console.error('\nCannot create admin account:\n');
    for (const p of problems) console.error('  - ' + p);
    console.error('\nSet the values in .env (see .env.example) and run again.\n');
    process.exit(1);
}

const hash = await hashPassword(password);
const existing = one('SELECT * FROM admin_users WHERE email = ?', [email]);
const ts = new Date().toISOString();

if (existing) {
    run('UPDATE admin_users SET name = ?, password_hash = ?, updated_at = ? WHERE id = ?', [name, hash, ts, existing.id]);
    run('UPDATE sessions SET revoked_at = ? WHERE admin_id = ? AND revoked_at IS NULL', [ts, existing.id]);
    console.log(`\nUpdated admin: ${email} (id ${existing.id}) — all existing sessions revoked.\n`);
} else {
    const result = run(
        'INSERT INTO admin_users (email, name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        [email, name, hash, ts, ts],
    );
    console.log(`\nCreated admin: ${email} (id ${result.lastInsertRowid})\n`);
}

console.log(`Database: ${config.dataDir}`);
console.log('Sign in at /admin/login\n');
