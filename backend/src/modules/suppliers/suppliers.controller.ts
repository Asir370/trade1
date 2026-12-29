import { Request, Response, NextFunction } from 'express';
import {
  createSupplierService,
  getSupplierByIdService,
  listSuppliersService,
  mapSupplierProductsService,
  recordSupplierPurchaseService,
  updateSupplierService,
} from './suppliers.service';
import { sendSuccess } from '../../utils/response';

export function listSuppliersController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listSuppliersService(), 'Suppliers retrieved');
  } catch (err) {
    next(err);
  }
}

export function getSupplierController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getSupplierByIdService(String(req.params.id)), 'Supplier retrieved');
  } catch (err) {
    next(err);
  }
}

export function createSupplierController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, createSupplierService(req.body, req.user!), 'Supplier added', 201);
  } catch (err) {
    next(err);
  }
}

export function updateSupplierController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, updateSupplierService(String(req.params.id), req.body, req.user!), 'Supplier updated');
  } catch (err) {
    next(err);
  }
}

export function mapSupplierProductsController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(
      res,
      mapSupplierProductsService(String(req.params.id), req.body.productIds, req.user!),
      'Supplier products mapped'
    );
  } catch (err) {
    next(err);
  }
}

export function recordSupplierPurchaseController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(
      res,
      recordSupplierPurchaseService(String(req.params.id), req.body, req.user!),
      'Purchase order recorded',
      201
    );
  } catch (err) {
    next(err);
  }
}
