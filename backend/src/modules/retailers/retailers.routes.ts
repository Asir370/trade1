import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  createRetailerController,
  getRetailerController,
  listRetailersController,
  updateRetailerController,
} from './retailers.controller';
import { createRetailerSchema, updateRetailerSchema } from './retailers.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'SALES', 'DEALER'), listRetailersController);
router.get('/:id', authorizeRoles('ADMIN', 'SALES', 'DEALER'), getRetailerController);
router.post('/', authorizeRoles('ADMIN', 'SALES'), validateBody(createRetailerSchema), createRetailerController);
router.patch('/:id', authorizeRoles('ADMIN', 'SALES'), validateBody(updateRetailerSchema), updateRetailerController);

export default router;
