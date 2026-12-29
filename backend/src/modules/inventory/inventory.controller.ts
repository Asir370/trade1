import { Request, Response, NextFunction } from 'express';
import {
  adjustStockService,
  getLowStockAlertsService,
  listInventoryService,
  listStockMovementsService,
} from './inventory.service';
import { sendSuccess } from '../../utils/response';

export function listInventoryController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = listInventoryService(req.query.warehouseId as string | undefined);
    sendSuccess(res, data, 'Inventory retrieved');
  } catch (err) {
    next(err);
  }
}

export function lowStockAlertsController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getLowStockAlertsService(), 'Low-stock alerts retrieved');
  } catch (err) {
    next(err);
  }
}

export function stockMovementsController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(
      res,
      listStockMovementsService(req.query.productId as string | undefined),
      'Stock movements retrieved'
    );
  } catch (err) {
    next(err);
  }
}

export function adjustStockController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, adjustStockService(req.body, req.user!), 'Stock adjusted');
  } catch (err) {
    next(err);
  }
}
