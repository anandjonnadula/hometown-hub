import { z } from 'zod';
import { isValidId } from '../services/access.js';

/** A 24-char hex Mongo ObjectId. */
export const objectId = z.string().trim().refine(isValidId, { message: 'Invalid id' });

/** Path params */
export const idParam = z.object({ id: objectId });

/**
 * Accepts an array, a JSON array string, or a comma-separated string (multipart forms send strings).
 * Trims, drops empties, de-duplicates.
 */
export const stringArray = ({ max = 20, itemMax = 300, lowercase = false } = {}) =>
  z.preprocess(
    (value) => {
      if (value === undefined || value === null || value === '') return [];
      if (Array.isArray(value)) return value;
      if (typeof value === 'string') {
        const s = value.trim();
        if (s.startsWith('[')) {
          try {
            return JSON.parse(s);
          } catch {
            return [s];
          }
        }
        return s.split(',');
      }
      return value;
    },
    z
      .array(z.string())
      .transform((arr) => {
        const cleaned = arr.map((v) => (lowercase ? v.trim().toLowerCase() : v.trim())).filter(Boolean);
        return [...new Set(cleaned)];
      })
      .pipe(z.array(z.string().max(itemMax, `Each item must be at most ${itemMax} characters`)).max(max, `At most ${max} items allowed`))
  );

const TRUE_WORDS = new Set(['true', '1', 'yes', 'on']);
const FALSE_WORDS = new Set(['false', '0', 'no', 'off']);

/**
 * Accepts true/false, 1/0 and the strings "true"/"false", "1"/"0", "yes"/"no", "on"/"off" (any case).
 * Anything else fails validation instead of silently becoming false.
 */
export const boolish = z.preprocess(
  (v) => {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'string') {
      const s = v.trim().toLowerCase();
      if (TRUE_WORDS.has(s)) return true;
      if (FALSE_WORDS.has(s)) return false;
      return v;
    }
    if (v === 1 || v === 0) return v === 1;
    return v;
  },
  z.boolean({ error: (issue) => (issue.input === undefined ? 'This field is required' : 'Must be true or false') })
);

const shortText = (label, max = 80) =>
  z.string({ error: `${label} must be text` }).trim().max(max, `${label} must be at most ${max} characters`).optional();

/** Location object. Multipart forms may send it as a JSON string; a string that is not valid JSON is rejected. */
export const locationSchema = z.preprocess(
  (v) => {
    if (typeof v === 'string') {
      if (v.trim() === '') return {};
      try {
        return JSON.parse(v);
      } catch {
        return v; // not JSON: let the object schema reject it with a 400
      }
    }
    return v;
  },
  z.object(
    {
      village: shortText('Village'),
      city: shortText('City'),
      district: shortText('District'),
      state: shortText('State'),
      country: shortText('Country'),
    },
    { error: 'Location must be an object with village, city, district, state or country' }
  )
);

/** ?page=&limit= */
export const paginationQuery = z.object({
  page: z.coerce
    .number({ error: 'Page must be a number' })
    .int('Page must be a whole number')
    .min(1, 'Page must be 1 or more')
    .optional(),
  limit: z.coerce
    .number({ error: 'Limit must be a number' })
    .int('Limit must be a whole number')
    .min(1, 'Limit must be 1 or more')
    .max(50, 'Limit must be 50 or less')
    .optional(),
});

export const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || /^https?:\/\/[^\s]+$/i.test(v), { message: 'Must be a valid http(s) link' })
  .optional();

export { z };
