import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  createDispatchController,
  getDispatchController,
  listDispatchesController,
  updateDispatchStatusController,
} from './dispatch.controller';
import { createDispatchSchema, updateDispatchStatusSchema } from './dispatch.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'INVENTORY', 'SALES', 'DEALER'), listDispatchesController);
router.get('/:id', authorizeRoles('ADMIN', 'INVENTORY', 'SALES', 'DEALER'), getDispatchController);
router.post('/', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(createDispatchSchema), createDispatchController);
router.patch('/:id/status', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(updateDispatchStatusSchema), updateDispatchStatusController);

export default router;
