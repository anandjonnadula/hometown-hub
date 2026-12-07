import { z, boolish, paginationQuery } from './common.js';

/** Treats "" (e.g. ?role=) as "not provided" so empty query values fall back to defaults. */
const emptyToUndefined = (schema) => z.preprocess((v) => (v === '' || v === null ? undefined : v), schema);

const searchText = emptyToUndefined(z.string().trim().max(100, 'Search must be 100 characters or fewer').optional());

export const CATEGORY_TYPES = ['community', 'post'];

export const adminCommunitiesQuery = paginationQuery.extend({
  status: emptyToUndefined(
    z.enum(['pending', 'approved', 'rejected', 'all'], { message: 'Invalid community status' }).default('pending')
  ),
  search: searchText,
});

export const reviewCommunityBody = z.object({
  status: z.enum(['approved', 'rejected'], { message: 'Choose whether to approve or reject this community' }),
  rejectionReason: z.string().trim().max(500, 'Reason must be 500 characters or fewer').optional().default(''),
});

export const adminUsersQuery = paginationQuery.extend({
  search: searchText,
  role: emptyToUndefined(z.enum(['user', 'platform_admin'], { message: 'Invalid role' }).optional()),
  status: emptyToUndefined(z.enum(['active', 'suspended'], { message: 'Invalid account status' }).optional()),
});

export const updateUserBody = z
  .object({
    status: z.enum(['active', 'suspended'], { message: 'Status must be active or suspended' }).optional(),
    role: z.enum(['user', 'platform_admin'], { message: 'Role must be user or platform_admin' }).optional(),
  })
  .refine((v) => v.status !== undefined || v.role !== undefined, { message: 'Nothing to update. Send a status or role.' });

export const categoriesQuery = z.object({
  type: emptyToUndefined(z.enum(CATEGORY_TYPES, { message: 'Type must be community or post' }).optional()),
});

const categoryName = z
  .string({ message: 'Category name is required' })
  .trim()
  .min(2, 'Category name must be at least 2 characters')
  .max(40, 'Category name must be 40 characters or fewer');
const categoryType = z.enum(CATEGORY_TYPES, { message: 'Type must be community or post' });
const categoryDescription = z.string().trim().max(200, 'Description must be 200 characters or fewer');
const categoryIcon = z.string().trim().max(40, 'Icon must be 40 characters or fewer');

export const createCategoryBody = z.object({
  name: categoryName,
  type: categoryType,
  description: categoryDescription.optional().default(''),
  icon: categoryIcon.optional().default(''),
  isActive: boolish.optional().default(true),
});

export const updateCategoryBody = z
  .object({
    name: categoryName.optional(),
    type: categoryType.optional(),
    description: categoryDescription.optional(),
    icon: categoryIcon.optional(),
    isActive: boolish.optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Nothing to update' });
