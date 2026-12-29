import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  createWarehouseController,
  deleteWarehouseController,
  listAllocationsController,
  listWarehousesController,
  receiveGoodsController,
  updateAllocationController,
  updateWarehouseController,
} from './warehouse.controller';
import {
  createWarehouseSchema,
  goodsReceiptSchema,
  updatePickingSchema,
  updateWarehouseSchema,
} from './warehouse.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'INVENTORY', 'SALES', 'FINANCE', 'DEALER'), listWarehousesController);
router.post('/', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(createWarehouseSchema), createWarehouseController);
router.patch('/:id', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(updateWarehouseSchema), updateWarehouseController);
router.delete('/:id', authorizeRoles('ADMIN', 'INVENTORY'), deleteWarehouseController);
router.post('/goods-receipt', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(goodsReceiptSchema), receiveGoodsController);
router.get('/allocations', authorizeRoles('ADMIN', 'INVENTORY'), listAllocationsController);
router.post('/allocations', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(updatePickingSchema), updateAllocationController);

export default router;
