import { z, locationSchema, boolish, paginationQuery, idParam } from './common.js';

export { idParam };

export const myCommunitiesQuery = z.object({
  status: z.enum(['approved', 'pending'], { error: 'Status must be approved or pending' }).optional().default('approved'),
});

export const updateMeBody = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60, 'Name must be at most 60 characters').optional(),
  bio: z.string().trim().max(300, 'Bio must be at most 300 characters').optional(),
  currentCity: z.string().trim().max(80, 'Current city must be at most 80 characters').optional(),
  hometown: locationSchema.optional(),
  onboarded: boolish.optional(),
  removeAvatar: boolish.optional(),
  removeCover: boolish.optional(),
});

export const userPostsQuery = paginationQuery;
