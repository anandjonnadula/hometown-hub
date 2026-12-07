import { z, objectId, paginationQuery } from './common.js';
import { REPORT_REASONS } from '../models/index.js';

export const REPORT_TARGET_TYPES = ['post', 'comment', 'user', 'community'];
export const REPORT_STATUSES = ['open', 'resolved', 'dismissed'];
export const REPORT_ACTIONS = ['none', 'hide_content', 'delete_content', 'suspend_user'];

/** Treats "" (e.g. ?status=) as "not provided" so empty query values fall back to defaults. */
const emptyToUndefined = (schema) => z.preprocess((v) => (v === '' || v === null ? undefined : v), schema);

export const createReportBody = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES, { message: 'Please choose what you are reporting' }),
  targetId: objectId,
  reason: z.enum(REPORT_REASONS, { message: 'Please choose a reason for your report' }),
  details: z.string().trim().max(1000, 'Details must be 1000 characters or fewer').optional().default(''),
});

export const communityReportsQuery = paginationQuery.extend({
  status: emptyToUndefined(z.enum([...REPORT_STATUSES, 'all'], { message: 'Invalid report status' }).default('open')),
});

export const adminReportsQuery = paginationQuery.extend({
  status: emptyToUndefined(z.enum([...REPORT_STATUSES, 'all'], { message: 'Invalid report status' }).default('open')),
  targetType: emptyToUndefined(z.enum(REPORT_TARGET_TYPES, { message: 'Invalid report type' }).optional()),
});

export const resolveReportBody = z.object({
  status: z.enum(['resolved', 'dismissed'], { message: 'Choose whether to resolve or dismiss this report' }),
  resolution: z.string().trim().max(500, 'Resolution notes must be 500 characters or fewer').optional().default(''),
  action: emptyToUndefined(z.enum(REPORT_ACTIONS, { message: 'Invalid moderation action' }).default('none')),
});

/** GET /reports/mine?targetType=&targetId= */
export const myReportQuery = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES, { message: 'Invalid report type' }),
  targetId: objectId,
});
