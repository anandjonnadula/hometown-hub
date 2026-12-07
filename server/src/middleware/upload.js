import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

/** Multer instance: images only, kept in memory, max 5 MB each. Use upload.single('image') or upload.array('images', 4). */
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 4 },
  fileFilter(_req, file, cb) {
    if (ALLOWED.has(file.mimetype)) return cb(null, true);
    return cb(ApiError.badRequest('Only JPG, PNG, WEBP or GIF images are allowed'));
  },
});
