import { Request, Response, NextFunction } from 'express';
import {
  assignPriceListService,
  assignSalesRepService,
  createDealerService,
  getDealerBalanceService,
  getDealerByIdService,
  getDealerOrdersService,
  listDealersService,
  setCreditLimitService,
  updateDealerService,
} from './dealers.service';
import { sendSuccess } from '../../utils/response';

export function listDealersController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listDealersService(req.user!), 'Dealers retrieved');
  } catch (err) {
    next(err);
  }
}

export function getDealerController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getDealerByIdService(String(req.params.id), req.user!), 'Dealer retrieved');
  } catch (err) {
    next(err);
  }
}

export function createDealerController(req: Request, res: Response, next: NextFunction) {
  try {
    const dealer = createDealerService(req.body, req.user!);
    sendSuccess(res, dealer, 'Dealer registered successfully', 201);
  } catch (err) {
    next(err);
  }
}

export function updateDealerController(req: Request, res: Response, next: NextFunction) {
  try {
    const dealer = updateDealerService(String(req.params.id), req.body, req.user!);
    sendSuccess(res, dealer, 'Dealer updated');
  } catch (err) {
    next(err);
  }
}

export function assignSalesRepController(req: Request, res: Response, next: NextFunction) {
  try {
    const dealer = assignSalesRepService(String(req.params.id), req.body.salesRepId, req.user!);
    sendSuccess(res, dealer, 'Sales representative assigned');
  } catch (err) {
    next(err);
  }
}

export function setCreditLimitController(req: Request, res: Response, next: NextFunction) {
  try {
    const dealer = setCreditLimitService(String(req.params.id), req.body.creditLimit, req.user!);
    sendSuccess(res, dealer, 'Credit limit updated');
  } catch (err) {
    next(err);
  }
}

export function assignPriceListController(req: Request, res: Response, next: NextFunction) {
  try {
    const dealer = assignPriceListService(String(req.params.id), req.body.priceListId, req.user!);
    sendSuccess(res, dealer, 'Price list assigned');
  } catch (err) {
    next(err);
  }
}

export function getDealerOrdersController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getDealerOrdersService(String(req.params.id), req.user!), 'Dealer orders retrieved');
  } catch (err) {
    next(err);
  }
}

export function getDealerBalanceController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getDealerBalanceService(String(req.params.id), req.user!), 'Dealer balance retrieved');
  } catch (err) {
    next(err);
  }
}
