import { Request, Response, NextFunction } from 'express';
import {
  activityLogsService,
  collectionsReportService,
  dealerReportService,
  inventoryReportService,
  outstandingReportService,
  productPerformanceService,
  salesReportService,
  salesRepPerformanceService,
  commissionReportService,
  profitabilityReportService,
  dealerProfitabilityReportService,
  salespersonProfitabilityReportService,
} from './reports.service';
import { sendSuccess } from '../../utils/response';
import { buildReportsPdf, buildReportsWorkbook } from './export.service';

export function salesReportController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, salesReportService(), 'Sales report generated');
  } catch (err) {
    next(err);
  }
}

export function inventoryReportController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, inventoryReportService(), 'Inventory report generated');
  } catch (err) {
    next(err);
  }
}

export function dealerReportController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, dealerReportService(), 'Dealer report generated');
  } catch (err) {
    next(err);
  }
}

export function outstandingReportController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, outstandingReportService(), 'Outstanding payments report generated');
  } catch (err) {
    next(err);
  }
}

export function collectionsReportController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, collectionsReportService(), 'Collections report generated');
  } catch (err) {
    next(err);
  }
}

export function productPerformanceController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, productPerformanceService(), 'Product performance report generated');
  } catch (err) {
    next(err);
  }
}

export function salesRepPerformanceController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, salesRepPerformanceService(), 'Sales rep performance report generated');
  } catch (err) {
    next(err);
  }
}

export function activityLogsController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, activityLogsService(req.user!), 'Activity logs retrieved');
  } catch (err) {
    next(err);
  }
}

export function commissionReportController(_req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, commissionReportService(), 'Commission report generated'); } catch (err) { next(err); }
}

export function profitabilityReportController(_req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, profitabilityReportService(), 'Profitability report generated'); } catch (err) { next(err); }
}

export function dealerProfitabilityReportController(_req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, dealerProfitabilityReportService(), 'Dealer profitability report generated'); } catch (err) { next(err); }
}

export function salespersonProfitabilityReportController(_req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, salespersonProfitabilityReportService(), 'Salesperson profitability report generated'); } catch (err) { next(err); }
}

export async function reportsExcelExportController(_req: Request, res: Response, next: NextFunction) {
  try {
    const workbook = await buildReportsWorkbook();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="E26_Trade_Report_${new Date().toISOString().slice(0, 10)}.xlsx"`);
    res.send(workbook);
  } catch (err) {
    next(err);
  }
}

export async function reportsPdfExportController(_req: Request, res: Response, next: NextFunction) {
  try {
    const pdf = await buildReportsPdf();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="E26_Trade_Report_${new Date().toISOString().slice(0, 10)}.pdf"`);
    res.send(pdf);
  } catch (err) {
    next(err);
  }
}
