import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { config, nowIso } from './config.js';
import { run } from './db.js';

const IMAGE_EXTS = ['.jpg', '.png', '.webp', '.avif'];

// Magic-byte signatures prevent content-type spoofing and executable uploads.
const SIGNATURES = [
    { ext: '.jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
    { ext: '.png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
    { ext: '.webp', test: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
    { ext: '.avif', test: (b) => b.subarray(4, 8).toString() === 'ftyp' && /avi[fs]/.test(b.subarray(8, 12).toString()) },
    { ext: '.pdf', test: (b) => b.subarray(0, 5).toString() === '%PDF-' },
];

function detect(buffer) {
    return SIGNATURES.find((sig) => sig.test(buffer))?.ext || null;
}

/**
 * Multer instance that buffers the whole file in memory.
 *
 * Deliberately no `fileFilter`: rejecting inside the filter aborts the request
 * mid-stream, so the browser can receive a connection reset instead of our
 * redirect. Size is capped by multer and the real type is decided from the
 * file's magic bytes in `storeUpload`.
 */
export function makeUploader(kind) {
    const maxBytes = kind === 'cv' ? config.maxPdfBytes : config.maxImageBytes;

    return multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: maxBytes, files: 1, fields: 30 },
    });
}

/** Validate bytes, write with a random name, persist a media row. */
export function storeUpload(file, kind) {
    const detected = detect(file.buffer);
    const allowedExt = kind === 'cv' ? ['.pdf'] : IMAGE_EXTS;
    if (!detected || !allowedExt.includes(detected)) {
        throw new Error(kind === 'cv'
            ? 'That file is not a valid PDF. Only PDF documents can be uploaded as a CV.'
            : 'That file is not a valid JPEG, PNG, WebP, or AVIF image.');
    }

    // Reject anything that looks like an executable or HTML payload.
    const head = file.buffer.subarray(0, 512).toString('latin1').toLowerCase();
    if (head.includes('<script') || head.includes('<?php') || head.includes('#!/')) {
        throw new Error('File contents rejected.');
    }

    const folder = kind === 'cv' ? 'cv' : 'images';
    const name = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${detected}`;
    const dir = path.join(config.uploadDir, folder);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name), file.buffer, { mode: 0o644 });

    const relative = path.posix.join(folder, name);
    const result = run(
        `INSERT INTO media (filename, original_name, path, mime, kind, size, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [name, String(file.originalname || name).slice(0, 200), relative, file.mimetype, kind, file.size, nowIso()],
    );

    return { id: Number(result.lastInsertRowid), path: relative, url: `/uploads/${relative}`, name, size: file.size, kind };
}

export function removeMediaFile(relativePath) {
    const clean = String(relativePath || '').replace(/\\/g, '/');
    if (!clean || clean.includes('..')) return;
    const full = path.join(config.uploadDir, clean);
    if (!full.startsWith(config.uploadDir)) return;
    fs.rm(full, { force: true }, () => {});
}
