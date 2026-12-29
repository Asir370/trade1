import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createOperationController, listOperationsController, updateOperationController } from './operations.controller';
import { createOperationSchema, updateOperationSchema } from './operations.validation';

const router = Router();
router.use(authenticate);
router.get('/', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'FINANCE'), listOperationsController);
router.post('/', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'FINANCE'), validateBody(createOperationSchema), createOperationController);
router.patch('/:id', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'FINANCE'), validateBody(updateOperationSchema), updateOperationController);
export default router;
