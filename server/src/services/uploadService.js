import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { cloudinary } from '../config/cloudinary.js';
import { ApiError } from '../utils/ApiError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');

export const INVALID_IMAGE_MESSAGE = 'Only JPG, PNG, WEBP or GIF images are allowed';

const CLOUDINARY_FOLDER = 'hometown-hub';

const startsWith = (buffer, bytes, offset = 0) =>
  buffer.length >= offset + bytes.length && bytes.every((b, i) => buffer[offset + i] === b);

const ascii = (text) => [...text].map((ch) => ch.charCodeAt(0));

/**
 * Works out the real image type from the file's first bytes (its "magic number"),
 * so a renamed HTML or script file cannot pass as an image just by claiming image/png.
 * Returns the file extension (jpg | png | gif | webp) or null.
 */
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return 'jpg';
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(buffer, ascii('GIF87a')) || startsWith(buffer, ascii('GIF89a'))) return 'gif';
  if (startsWith(buffer, ascii('RIFF')) && startsWith(buffer, ascii('WEBP'), 8)) return 'webp';
  return null;
}

/** Throws a 400 unless the multer file really is a JPG, PNG, GIF or WEBP image. Returns its extension. */
export function assertImage(file) {
  const type = detectImageType(file?.buffer);
  if (!type) throw ApiError.badRequest(INVALID_IMAGE_MESSAGE);
  return type;
}

function uploadToCloudinary(buffer, folder) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${CLOUDINARY_FOLDER}/${folder}`,
        resource_type: 'image',
        transformation: [{ width: 1600, height: 1600, crop: 'limit' }, { quality: 'auto', fetch_format: 'auto' }],
      },
      (err, result) => (err ? reject(err) : resolve(result.secure_url))
    );
    stream.end(buffer);
  });
}

async function saveLocally(buffer, ext, folder) {
  const dir = path.join(UPLOAD_ROOT, folder);
  await fs.mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(dir, name), buffer);
  return `${env.publicUrl}/uploads/${folder}/${name}`;
}

/**
 * Stores one multer file (memory storage) and returns its public URL.
 * Checks the real bytes first, then uses Cloudinary when configured, otherwise the local /uploads folder.
 */
export async function saveImage(file, folder = 'misc') {
  if (!file) return '';
  const ext = assertImage(file);
  if (env.useCloudinary) return uploadToCloudinary(file.buffer, folder);
  return saveLocally(file.buffer, ext, folder);
}

export async function saveImages(files = [], folder = 'misc') {
  // Check every file before storing any, so one bad file does not leave the others orphaned.
  files.forEach(assertImage);
  return Promise.all(files.map((f) => saveImage(f, folder)));
}

/* ------------------------------------------------------------- deleting */

/** Absolute path of a file we stored under /uploads, or null for anything else (external links, traversal). */
function localUploadPath(url) {
  let pathname;
  if (url.startsWith('/uploads/')) {
    pathname = url;
  } else if (env.publicUrl && url.startsWith(`${env.publicUrl}/uploads/`)) {
    pathname = url.slice(env.publicUrl.length);
  } else {
    return null;
  }
  const relative = decodeURIComponent(pathname.split(/[?#]/)[0]).slice('/uploads/'.length);
  const full = path.resolve(UPLOAD_ROOT, relative);
  return full.startsWith(UPLOAD_ROOT + path.sep) ? full : null;
}

/**
 * Cloudinary public id ("hometown-hub/posts/abc") of an image we uploaded, or null.
 * Only our own folder is ever touched.
 */
export function cloudinaryPublicId(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.hostname !== 'res.cloudinary.com') return null;
  const parts = parsed.pathname.split('/').filter(Boolean);
  const uploadAt = parts.indexOf('upload');
  if (uploadAt === -1) return null;
  let rest = parts.slice(uploadAt + 1);
  const versionAt = rest.findIndex((p) => /^v\d+$/.test(p));
  if (versionAt !== -1) rest = rest.slice(versionAt + 1);
  if (rest[0] !== CLOUDINARY_FOLDER || rest.length < 2) return null;
  return decodeURIComponent(rest.join('/')).replace(/\.[a-z0-9]+$/i, '');
}

/**
 * Best-effort removal of images we stored (local /uploads files or Cloudinary uploads).
 * Never throws: missing files, external links and Cloudinary errors are ignored.
 */
export async function removeImages(urls = []) {
  const list = (Array.isArray(urls) ? urls : [urls]).filter((u) => typeof u === 'string' && u);
  await Promise.all(
    list.map(async (url) => {
      try {
        const file = localUploadPath(url);
        if (file) {
          await fs.unlink(file);
          return;
        }
        const publicId = env.useCloudinary ? cloudinaryPublicId(url) : null;
        if (publicId) await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
      } catch {
        // Already gone or not reachable: nothing else to do.
      }
    })
  );
}
