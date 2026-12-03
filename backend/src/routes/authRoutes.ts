import {Router} from 'express';
import AuthController from '../controllers/authController';
import {loginRateLimiter} from '../middleware/rateLimit';

const router = Router();

router.post('/login', loginRateLimiter, AuthController.login);

export default router;
