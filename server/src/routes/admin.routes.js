import { Router } from 'express';
import { requireAuth, requirePlatformAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/common.js';
import {
  adminCommunitiesQuery,
  reviewCommunityBody,
  adminUsersQuery,
  updateUserBody,
  categoriesQuery,
  createCategoryBody,
  updateCategoryBody,
} from '../validators/admin.validators.js';
import { adminReportsQuery, resolveReportBody } from '../validators/report.validators.js';
import {
  getStats,
  listCommunities,
  reviewCommunity,
  deleteCommunity,
  listUsers,
  updateUser,
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/admin.controller.js';
import { listAdminReports, resolveReport } from '../controllers/report.controller.js';

const router = Router();

// Applied per route (never router.use without a path): logged in, active, platform admin.
const adminOnly = [requireAuth, requirePlatformAdmin];

router.get('/admin/stats', adminOnly, getStats);

router.get('/admin/communities', adminOnly, validate({ query: adminCommunitiesQuery }), listCommunities);
router.patch('/admin/communities/:id', adminOnly, validate({ params: idParam, body: reviewCommunityBody }), reviewCommunity);
router.delete('/admin/communities/:id', adminOnly, validate({ params: idParam }), deleteCommunity);

router.get('/admin/users', adminOnly, validate({ query: adminUsersQuery }), listUsers);
router.patch('/admin/users/:id', adminOnly, validate({ params: idParam, body: updateUserBody }), updateUser);

router.get('/admin/categories', adminOnly, validate({ query: categoriesQuery }), listCategories);
router.post('/admin/categories', adminOnly, validate({ body: createCategoryBody }), createCategory);
router.put('/admin/categories/:id', adminOnly, validate({ params: idParam, body: updateCategoryBody }), updateCategory);
router.delete('/admin/categories/:id', adminOnly, validate({ params: idParam }), deleteCategory);

router.get('/admin/reports', adminOnly, validate({ query: adminReportsQuery }), listAdminReports);
router.patch('/admin/reports/:id', adminOnly, validate({ params: idParam, body: resolveReportBody }), resolveReport);

export default router;
