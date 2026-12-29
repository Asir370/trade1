import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  assignPriceListController,
  assignSalesRepController,
  createDealerController,
  getDealerBalanceController,
  getDealerController,
  getDealerOrdersController,
  listDealersController,
  setCreditLimitController,
  updateDealerController,
} from './dealers.controller';
import {
  assignPriceListSchema,
  assignSalesRepSchema,
  createDealerSchema,
  setCreditLimitSchema,
  updateDealerSchema,
} from './dealers.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'SALES', 'FINANCE', 'INVENTORY', 'DEALER'), listDealersController);
router.get('/:id', authorizeRoles('ADMIN', 'SALES', 'FINANCE', 'INVENTORY', 'DEALER'), getDealerController);
router.post('/', authorizeRoles('ADMIN', 'SALES'), validateBody(createDealerSchema), createDealerController);
router.patch('/:id', authorizeRoles('ADMIN', 'SALES'), validateBody(updateDealerSchema), updateDealerController);
router.patch('/:id/assign-sales-rep', authorizeRoles('ADMIN'), validateBody(assignSalesRepSchema), assignSalesRepController);
router.patch('/:id/credit-limit', authorizeRoles('ADMIN', 'FINANCE'), validateBody(setCreditLimitSchema), setCreditLimitController);
router.patch('/:id/price-list', authorizeRoles('ADMIN', 'SALES'), validateBody(assignPriceListSchema), assignPriceListController);
router.get('/:id/orders', authorizeRoles('ADMIN', 'SALES', 'FINANCE', 'DEALER'), getDealerOrdersController);
router.get('/:id/balance', authorizeRoles('ADMIN', 'SALES', 'FINANCE', 'DEALER'), getDealerBalanceController);

export default router;
