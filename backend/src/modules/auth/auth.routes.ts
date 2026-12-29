import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { loginController, logoutController, meController } from './auth.controller';
import { loginSchema } from './auth.validation';

const router = Router();

router.post('/login', validateBody(loginSchema), loginController);
router.post('/logout', authenticate, logoutController);
router.get('/me', authenticate, meController);

export default router;
