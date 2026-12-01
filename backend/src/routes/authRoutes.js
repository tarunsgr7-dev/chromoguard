import { Router } from 'express';
import { getCurrentUser, loginLocalUser } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/login', loginLocalUser);
router.get('/me', requireAuth, getCurrentUser);

export default router;
