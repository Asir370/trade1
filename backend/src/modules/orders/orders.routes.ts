import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  createOrderController,
  getOrderController,
  listOrdersController,
  updateOrderStatusController,
} from './orders.controller';
import { createOrderSchema, updateOrderStatusSchema } from './orders.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER'), listOrdersController);
router.get('/:id', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER'), getOrderController);
router.post('/', authorizeRoles('ADMIN', 'SALES', 'DEALER'), validateBody(createOrderSchema), createOrderController);
router.patch('/:id/status', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'DEALER'), validateBody(updateOrderStatusSchema), updateOrderStatusController);

export default router;
