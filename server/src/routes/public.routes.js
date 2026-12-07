import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { categoriesQuery } from '../validators/admin.validators.js';
import { listPublicCategories, getPublicStats } from '../controllers/public.controller.js';

// No auth required: these power the landing page and public forms.
const router = Router();

router.get('/categories', validate({ query: categoriesQuery }), listPublicCategories);
router.get('/stats/public', getPublicStats);

export default router;
