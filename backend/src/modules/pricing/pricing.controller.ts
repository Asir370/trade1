import { Request, Response, NextFunction } from 'express';
import {
  createPriceListService,
  createPromotionService,
  listPriceListsService,
  resolveDealerUnitPrice,
  setDealerProductPriceService,
} from './pricing.service';
import { sendSuccess } from '../../utils/response';

export function listPricingController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listPriceListsService(), 'Pricing configuration retrieved');
  } catch (err) {
    next(err);
  }
}

export function createPriceListController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, createPriceListService(req.body, req.user!), 'Price list created', 201);
  } catch (err) {
    next(err);
  }
}

export function setDealerPriceController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(
      res,
      setDealerProductPriceService(req.body, req.user!),
      'Dealer-specific price saved'
    );
  } catch (err) {
    next(err);
  }
}

export function createPromotionController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, createPromotionService(req.body, req.user!), 'Promotion created', 201);
  } catch (err) {
    next(err);
  }
}

export function calculateDealerPriceController(req: Request, res: Response, next: NextFunction) {
  try {
    const dealerId = String(req.query.dealerId || req.user?.dealerId || '');
    const productId = String(req.query.productId || '');
    sendSuccess(res, resolveDealerUnitPrice(dealerId, productId), 'Resolved dealer unit price');
  } catch (err) {
    next(err);
  }
}
