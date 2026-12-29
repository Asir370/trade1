import { Request, Response, NextFunction } from 'express';
import {
  createWarehouseService,
  deleteWarehouseService,
  listAllocationsService,
  listWarehousesService,
  receiveGoodsService,
  updateAllocationService,
  updateWarehouseService,
} from './warehouse.service';
import { sendSuccess } from '../../utils/response';

export function listWarehousesController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listWarehousesService(), 'Warehouses retrieved');
  } catch (err) {
    next(err);
  }
}

export function createWarehouseController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, createWarehouseService(req.body, req.user!), 'Warehouse created', 201);
  } catch (err) {
    next(err);
  }
}

export function receiveGoodsController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, receiveGoodsService(req.body, req.user!), 'Goods receipt recorded', 201);
  } catch (err) {
    next(err);
  }
}

export function updateAllocationController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, updateAllocationService(req.body, req.user!), 'Picking & packing updated');
  } catch (err) {
    next(err);
  }
}

export function updateWarehouseController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, updateWarehouseService(String(req.params.id), req.body, req.user!), 'Warehouse updated');
  } catch (err) {
    next(err);
  }
}

export function deleteWarehouseController(req: Request, res: Response, next: NextFunction) {
  try {
    deleteWarehouseService(String(req.params.id), req.user!);
    sendSuccess(res, null, 'Warehouse deleted');
  } catch (err) {
    next(err);
  }
}

export function listAllocationsController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listAllocationsService(), 'Allocations retrieved');
  } catch (err) {
    next(err);
  }
}
