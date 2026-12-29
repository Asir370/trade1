import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  listPaymentsController,
  overduePaymentsController,
  recordPaymentController,
  recordRefundController,
  paymentReceiptController,
} from './payments.controller';
import { recordPaymentSchema, recordRefundSchema } from './payments.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'FINANCE', 'DEALER'), listPaymentsController);
router.get('/overdue', authorizeRoles('ADMIN', 'FINANCE'), overduePaymentsController);
router.get('/:id/receipt', authorizeRoles('ADMIN', 'FINANCE', 'DEALER'), paymentReceiptController);
router.post('/', authorizeRoles('ADMIN', 'FINANCE'), validateBody(recordPaymentSchema), recordPaymentController);
router.post('/refunds', authorizeRoles('ADMIN', 'FINANCE'), validateBody(recordRefundSchema), recordRefundController);

export default router;
