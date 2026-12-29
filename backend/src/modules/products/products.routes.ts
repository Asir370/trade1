import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  bulkCreateProductsController,
  createProductController,
  deleteProductController,
  getProductController,
  importExcelProductsController,
  listProductsController,
  updateProductController,
} from './products.controller';
import {
  bulkCreateProductsSchema,
  createProductSchema,
  importExcelProductsSchema,
  updateProductSchema,
} from './products.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER'), listProductsController);
router.post('/bulk', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(bulkCreateProductsSchema), bulkCreateProductsController);
router.post('/import-excel', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(importExcelProductsSchema), importExcelProductsController);
router.get('/:id', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER'), getProductController);
router.post('/', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(createProductSchema), createProductController);
router.patch('/:id', authorizeRoles('ADMIN', 'INVENTORY'), validateBody(updateProductSchema), updateProductController);
router.delete('/:id', authorizeRoles('ADMIN'), deleteProductController);

export default router;
