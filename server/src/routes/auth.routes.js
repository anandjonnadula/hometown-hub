import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { registerBody, loginBody, changePasswordBody } from '../validators/auth.validators.js';
import * as auth from '../controllers/auth.controller.js';

const router = Router();

router.post('/auth/register', authLimiter, validate({ body: registerBody }), auth.register);
router.post('/auth/login', authLimiter, validate({ body: loginBody }), auth.login);
router.get('/auth/me', requireAuth, auth.me);
router.get('/auth/session', auth.session);
router.post('/auth/logout', auth.logout);
router.put('/auth/password', requireAuth, validate({ body: changePasswordBody }), auth.changePassword);

export default router;
