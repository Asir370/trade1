import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  createSupplierController,
  getSupplierController,
  listSuppliersController,
  mapSupplierProductsController,
  recordSupplierPurchaseController,
  updateSupplierController,
} from './suppliers.controller';
import {
  createSupplierSchema,
  mapProductsSchema,
  recordPurchaseSchema,
  updateSupplierSchema,
} from './suppliers.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'INVENTORY'), listSuppliersController);
router.get('/:id', authorizeRoles('ADMIN', 'INVENTORY'), getSupplierController);
router.post('/', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(createSupplierSchema), createSupplierController);
router.patch('/:id', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(updateSupplierSchema), updateSupplierController);
router.post('/:id/products', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(mapProductsSchema), mapSupplierProductsController);
router.post('/:id/purchases', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(recordPurchaseSchema), recordSupplierPurchaseController);

export default router;
