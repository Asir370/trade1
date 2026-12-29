import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  createInvoiceController,
  getInvoiceController,
  listInvoicesController,
  updateInvoiceStatusController,
} from './invoices.controller';
import { createInvoiceSchema, updateInvoiceStatusSchema } from './invoices.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'FINANCE', 'SALES', 'DEALER'), listInvoicesController);
router.get('/:id', authorizeRoles('ADMIN', 'FINANCE', 'SALES', 'DEALER'), getInvoiceController);
router.post('/', authorizeRoles('ADMIN', 'FINANCE'), validateBody(createInvoiceSchema), createInvoiceController);
router.patch('/:id/status', authorizeRoles('ADMIN', 'FINANCE'), validateBody(updateInvoiceStatusSchema), updateInvoiceStatusController);

export default router;
