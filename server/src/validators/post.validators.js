import { z, idParam, stringArray, boolish, paginationQuery } from './common.js';

export { idParam };

const POST_TYPES = ['post', 'announcement'];

const content = (max, label) =>
  z
    .string({ message: `${label} must be text` })
    .trim()
    .max(max, `${label} can be at most ${max} characters`);

const tags = () => stringArray({ max: 10, itemMax: 30, lowercase: true });

const category = () => z.string({ message: 'Category must be text' }).trim().max(40, 'Category can be at most 40 characters');

/** GET /feed */
export const feedQuery = paginationQuery;

/** GET /communities/:id/posts */
export const communityPostsQuery = paginationQuery.extend({
  type: z.enum(POST_TYPES, { message: 'Type must be "post" or "announcement"' }).optional(),
});

/** POST /communities/:id/posts (JSON or multipart) */
export const createPostBody = z.object({
  content: content(5000, 'Your post').optional().default(''),
  type: z.enum(POST_TYPES, { message: 'Type must be "post" or "announcement"' }).optional().default('post'),
  tags: tags(),
  category: category().optional().default(''),
});

/** PUT /posts/:id */
export const updatePostBody = z.object({
  content: content(5000, 'Your post').optional(),
  tags: tags().optional(),
  category: category().optional(),
});

/** PATCH /posts/:id/pin */
export const pinBody = z.object({ isPinned: boolish.optional() });

/** PATCH /posts/:id/hide and PATCH /comments/:id/hide */
export const hideBody = z.object({ isHidden: boolish.optional() });

/** GET /posts/:id/comments */
export const commentsQuery = z.object({
  page: z.coerce.number({ message: 'Page must be a number' }).int().min(1, 'Page must be 1 or more').optional(),
  limit: z.coerce
    .number({ message: 'Limit must be a number' })
    .int()
    .min(1, 'Limit must be 1 or more')
    .max(50, 'Limit can be at most 50')
    .optional(),
});

/** POST /posts/:id/comments */
export const createCommentBody = z.object({
  content: z
    .string({ message: 'Write a comment first' })
    .trim()
    .min(1, 'Write a comment first')
    .max(2000, 'Comments can be at most 2000 characters'),
});
