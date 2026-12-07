import multer from 'multer';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: 'Each image must be 5 MB or smaller',
  LIMIT_FILE_COUNT: 'You can upload up to 4 images',
  LIMIT_UNEXPECTED_FILE: 'Too many images for this field, or an unexpected file was sent',
  LIMIT_PART_COUNT: 'This form has too many parts',
  LIMIT_FIELD_COUNT: 'This form has too many fields',
  LIMIT_FIELD_KEY: 'A form field name is too long',
  LIMIT_FIELD_VALUE: 'A form field value is too long',
};

const INVALID_UPLOAD = 'Invalid upload. Please try again.';

/** Errors thrown by busboy (inside multer) for broken multipart bodies: no boundary, truncated or malformed parts. */
const MALFORMED_MULTIPART = /^(Multipart: Boundary not found|Unexpected end of (form|file)|Malformed (part header|urlencoded form|content type)|Missing Content-Type|Unsupported content type)/i;

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Something went wrong';
  let errors = err.errors;

  if (err instanceof multer.MulterError) {
    status = 400;
    message = MULTER_MESSAGES[err.code] || INVALID_UPLOAD;
    errors = undefined;
  } else if (!(err instanceof ApiError) && !err?.status && MALFORMED_MULTIPART.test(err?.message || '')) {
    status = 400;
    message = INVALID_UPLOAD;
    errors = undefined;
  } else if (!(err instanceof ApiError) && (err?.code === 'ENOENT' || err?.syscall)) {
    // File system errors (e.g. a missing upload): never echo the absolute path in err.message.
    status = err.code === 'ENOENT' || err.code === 'ENOTDIR' ? 404 : 500;
    if (status === 500) console.error('[error]', err);
    message = status === 404 ? 'File not found' : 'Something went wrong. Please try again.';
    errors = undefined;
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = errors[0]?.message || 'Invalid input';
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = `Invalid ${err.path}`;
    errors = undefined;
  } else if (err?.code === 11000) {
    status = 409;
    const keys = Object.keys(err.keyValue || err.keyPattern || {});
    const field = keys[0] || 'value';
    if (field === 'email') message = 'An account with this email already exists';
    else if (keys.includes('targetId')) message = "You've already reported this. Our moderators will review it.";
    else if (keys.includes('user') && keys.includes('community')) message = 'You already have a membership in this community';
    else message = `That ${field} is already taken`;
    errors = undefined;
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON body';
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  } else if (!(err instanceof ApiError) && status === 500) {
    console.error('[error]', err);
    if (env.isProd) message = 'Something went wrong. Please try again.';
    errors = undefined;
  }

  const body = { success: false, message };
  // Machine-readable codes set on ApiErrors, e.g. ACCOUNT_SUSPENDED.
  if (err instanceof ApiError && typeof err.code === 'string') body.code = err.code;
  if (Array.isArray(errors) && errors.length) body.errors = errors;
  if (!env.isProd && status === 500 && !err?.syscall) body.stack = err.stack;
  res.status(status).json(body);
}
