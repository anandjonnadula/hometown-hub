export function slugify(text = '') {
  return String(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/**
 * Path segments that GET /communities/:slug can never reach, because static routes are
 * registered before it (community.routes.js: /communities/suggested, /communities/filters)
 * or the client uses them (/communities/new).
 */
export const RESERVED_SLUGS = new Set(['suggested', 'filters', 'new']);

/** Returns a slug that is not taken (or reserved) in the given model, adding -2, -3... when needed. */
export async function uniqueSlug(Model, text, filter = {}) {
  const base = slugify(text) || 'community';
  let slug = base;
  let n = 2;
  if (RESERVED_SLUGS.has(slug)) {
    slug = `${base}-${n}`;
    n += 1;
  }
  // eslint-disable-next-line no-await-in-loop
  while (await Model.exists({ ...filter, slug })) {
    slug = `${base}-${n}`;
    n += 1;
  }
  return slug;
}
