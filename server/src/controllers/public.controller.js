import { User, Community, Post, Event, Category } from '../models/index.js';
import { ok } from '../utils/http.js';

/** GET /categories?type=community|post : active categories sorted by name. */
export async function listPublicCategories(req, res) {
  const filter = { isActive: true };
  if (req.query.type) filter.type = req.query.type;
  const rows = await Category.find(filter)
    .select('name slug type description icon isActive')
    .collation({ locale: 'en' })
    .sort({ name: 1 })
    .lean();
  return ok(res, rows);
}

/** GET /stats/public : headline numbers for the landing page. */
export async function getPublicStats(_req, res) {
  const [users, communities, posts, events, cityNames] = await Promise.all([
    User.countDocuments(),
    Community.countDocuments({ status: 'approved' }),
    Post.countDocuments({ isHidden: { $ne: true } }),
    Event.countDocuments({ status: { $ne: 'cancelled' } }),
    Community.distinct('location.city', { status: 'approved' }),
  ]);
  const cities = new Set(
    cityNames
      .filter((c) => typeof c === 'string')
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean)
  ).size;
  return ok(res, { users, communities, posts, events, cities });
}
