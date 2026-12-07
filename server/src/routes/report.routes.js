import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/common.js';
import { createReportBody, communityReportsQuery, resolveReportBody, myReportQuery } from '../validators/report.validators.js';
import { createReport, listCommunityReports, resolveReport, myReportStatus } from '../controllers/report.controller.js';

// Admin report endpoints (/admin/reports...) live in admin.routes.js and share these handlers.
const router = Router();

router.post('/reports', requireAuth, writeLimiter, validate({ body: createReportBody }), createReport);

// Whether the caller already has an open report on a target, so the UI can show "Reported".
router.get('/reports/mine', requireAuth, validate({ query: myReportQuery }), myReportStatus);

router.get(
  '/communities/:id/reports',
  requireAuth,
  validate({ params: idParam, query: communityReportsQuery }),
  listCommunityReports
);

router.patch('/reports/:id', requireAuth, validate({ params: idParam, body: resolveReportBody }), resolveReport);

export default router;
