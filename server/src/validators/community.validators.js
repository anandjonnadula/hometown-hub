import { z, objectId, stringArray, boolish, locationSchema } from './common.js';

/** Turns empty query/form values into undefined so optional fields stay optional. */
const blankToUndefined = (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

const optionalQueryText = (max = 100) => z.preprocess(blankToUndefined, z.string().trim().max(max, `Must be at most ${max} characters`).optional());

const optionalEnum = (values, message) => z.preprocess(blankToUndefined, z.enum(values, { error: message }).optional());

const page = z.preprocess(blankToUndefined, z.coerce.number({ error: 'Page must be a number' }).int().min(1, 'Page must be 1 or more').optional());
const limit = z.preprocess(
  blankToUndefined,
  z.coerce.number({ error: 'Limit must be a number' }).int().min(1, 'Limit must be 1 or more').max(50, 'Limit can be at most 50').optional()
);

const PRIVACY = ['public', 'approval_required'];

const nameField = z
  .string({ error: 'Community name is required' })
  .trim()
  .min(3, 'Community name must be at least 3 characters')
  .max(80, 'Community name must be at most 80 characters');

const descriptionField = z
  .string({ error: 'Description is required' })
  .trim()
  .min(10, 'Description must be at least 10 characters')
  .max(1000, 'Description must be at most 1000 characters');

const categoryField = z.preprocess(blankToUndefined, z.string().trim().max(40, 'Category must be at most 40 characters').optional());

const privacyField = z.preprocess(
  blankToUndefined,
  z.enum(PRIVACY, { error: 'Privacy must be "public" or "approval_required"' }).optional()
);

const tagsField = stringArray({ max: 10, itemMax: 30, lowercase: true });
const rulesField = stringArray({ max: 20, itemMax: 300 });

const locText = (label, max = 80) => z.string().trim().max(max, `${label} must be at most ${max} characters`).optional();

/** Location for new communities: city and state are required. Accepts a JSON string from multipart forms. */
const createLocation = z.preprocess(
  (v) => {
    if (v === undefined || v === null || v === '') return {};
    if (typeof v === 'string') {
      try {
        return JSON.parse(v);
      } catch {
        return {};
      }
    }
    return v;
  },
  z.object(
    {
      village: locText('Village'),
      city: z.string({ error: 'City is required' }).trim().min(1, 'City is required').max(80, 'City must be at most 80 characters'),
      district: locText('District'),
      state: z.string({ error: 'State is required' }).trim().min(1, 'State is required').max(80, 'State must be at most 80 characters'),
      country: locText('Country'),
    },
    { error: 'Location is required' }
  )
);

// ---------- params ----------

export const slugParam = z.object({
  slug: z.string().trim().min(1, 'Community not found').max(120, 'Community not found'),
});

export const communityIdParam = z.object({ id: objectId });

export const memberParams = z.object({ id: objectId, userId: objectId });

// ---------- queries ----------

export const listCommunitiesQuery = z.object({
  search: optionalQueryText(100),
  state: optionalQueryText(80),
  city: optionalQueryText(80),
  category: optionalQueryText(40),
  sort: optionalEnum(['popular', 'newest', 'active'], 'Sort must be popular, newest or active'),
  page,
  limit,
});

export const listMembersQuery = z.object({
  status: optionalEnum(['approved', 'pending', 'banned'], 'Status must be approved, pending or banned'),
  role: optionalEnum(['member', 'moderator', 'admin'], 'Role must be member, moderator or admin'),
  search: optionalQueryText(80),
  page,
  limit,
});

// ---------- bodies ----------

export const createCommunityBody = z.object({
  name: nameField,
  description: descriptionField,
  location: createLocation,
  category: categoryField,
  tags: tagsField,
  rules: rulesField,
  privacy: privacyField,
});

export const updateCommunityBody = z.object({
  name: nameField.optional(),
  description: descriptionField.optional(),
  location: locationSchema.optional(),
  category: categoryField,
  tags: tagsField.optional(),
  rules: rulesField.optional(),
  privacy: privacyField,
  removeCover: boolish.optional(),
});

export const MEMBER_ACTIONS = ['approve', 'reject', 'ban', 'unban', 'remove', 'set_role'];

export const updateMemberBody = z
  .object({
    action: z.enum(MEMBER_ACTIONS, { error: 'Choose a valid action: approve, reject, ban, unban, remove or set_role' }),
    role: optionalEnum(['member', 'moderator', 'admin'], 'Role must be member, moderator or admin'),
  })
  .refine((b) => b.action !== 'set_role' || Boolean(b.role), { message: 'Choose a role to assign', path: ['role'] });

export const BULK_MEMBER_ACTIONS = ['approve', 'reject'];

export const bulkMembersBody = z.object({
  action: z.enum(BULK_MEMBER_ACTIONS, { error: 'Choose approve or reject' }),
});
