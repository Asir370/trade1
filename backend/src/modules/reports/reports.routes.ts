import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import {
  activityLogsController,
  collectionsReportController,
  dealerReportController,
  inventoryReportController,
  outstandingReportController,
  productPerformanceController,
  salesRepPerformanceController,
  salesReportController,
  reportsExcelExportController,
  reportsPdfExportController,
  commissionReportController,
  profitabilityReportController,
  dealerProfitabilityReportController,
  salespersonProfitabilityReportController,
} from './reports.controller';

const router = Router();
router.use(authenticate);

router.get('/sales', authorizeRoles('ADMIN', 'SALES', 'FINANCE'), salesReportController);
router.get('/orders', authorizeRoles('ADMIN', 'SALES', 'INVENTORY'), salesReportController);
router.get('/inventory', authorizeRoles('ADMIN', 'INVENTORY', 'FINANCE'), inventoryReportController);
router.get('/dealers', authorizeRoles('ADMIN', 'SALES', 'FINANCE'), dealerReportController);
router.get('/outstanding', authorizeRoles('ADMIN', 'FINANCE'), outstandingReportController);
router.get('/collections', authorizeRoles('ADMIN', 'FINANCE'), collectionsReportController);
router.get('/products', authorizeRoles('ADMIN', 'SALES', 'INVENTORY'), productPerformanceController);
router.get('/sales-reps', authorizeRoles('ADMIN', 'SALES'), salesRepPerformanceController);
router.get('/activity', authorizeRoles('ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER'), activityLogsController);
router.get('/commissions', authorizeRoles('ADMIN', 'SALES', 'FINANCE'), commissionReportController);
router.get('/profitability', authorizeRoles('ADMIN', 'SALES', 'FINANCE'), profitabilityReportController);
router.get('/profitability/dealers', authorizeRoles('ADMIN', 'SALES', 'FINANCE'), dealerProfitabilityReportController);
router.get('/profitability/salespersons', authorizeRoles('ADMIN', 'SALES', 'FINANCE'), salespersonProfitabilityReportController);
router.get('/export/excel', authorizeRoles('ADMIN', 'FINANCE'), reportsExcelExportController);
router.get('/export/pdf', authorizeRoles('ADMIN', 'FINANCE'), reportsPdfExportController);

export default router;
