import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  createReturnController,
  listReturnsController,
  reviewReturnController,
} from './returns.controller';
import { createReturnSchema, reviewReturnSchema } from './returns.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER'), listReturnsController);
router.post('/', authorizeRoles('ADMIN', 'SALES', 'DEALER'), validateBody(createReturnSchema), createReturnController);
router.patch('/:id/review', authorizeRoles('ADMIN', 'INVENTORY', 'FINANCE'), validateBody(reviewReturnSchema), reviewReturnController);

export default router;
