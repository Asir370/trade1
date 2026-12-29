import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  calculateDealerPriceController,
  createPriceListController,
  createPromotionController,
  listPricingController,
  setDealerPriceController,
} from './pricing.controller';
import {
  createPriceListSchema,
  createPromotionSchema,
  setDealerPriceSchema,
} from './pricing.validation';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('ADMIN', 'SALES', 'FINANCE', 'DEALER'), listPricingController);
router.get('/calculate', authorizeRoles('ADMIN', 'SALES', 'DEALER'), calculateDealerPriceController);
router.post('/lists', authorizeRoles('ADMIN'), validateBody(createPriceListSchema), createPriceListController);
router.post('/dealer-prices', authorizeRoles('ADMIN', 'SALES'), validateBody(setDealerPriceSchema), setDealerPriceController);
router.post('/promotions', authorizeRoles('ADMIN', 'SALES'), validateBody(createPromotionSchema), createPromotionController);

export default router;
