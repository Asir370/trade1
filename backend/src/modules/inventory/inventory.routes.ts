import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  adjustStockController,
  listInventoryController,
  lowStockAlertsController,
  stockMovementsController,
} from './inventory.controller';
import { adjustStockSchema } from './inventory.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'INVENTORY', 'SALES', 'DEALER'), listInventoryController);
router.get('/alerts/low-stock', authorizeRoles('ADMIN', 'INVENTORY'), lowStockAlertsController);
router.get('/movements', authorizeRoles('ADMIN', 'INVENTORY'), stockMovementsController);
router.post('/adjust', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(adjustStockSchema), adjustStockController);

export default router;
