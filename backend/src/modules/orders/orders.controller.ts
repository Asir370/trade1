import { Request, Response, NextFunction } from 'express';
import {
  createOrderService,
  getOrderByIdService,
  listOrdersService,
  updateOrderStatusService,
} from './orders.service';
import { sendSuccess } from '../../utils/response';

export function listOrdersController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listOrdersService(req.user!), 'Sales orders retrieved');
  } catch (err) {
    next(err);
  }
}

export function getOrderController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getOrderByIdService(String(req.params.id), req.user!), 'Sales order retrieved');
  } catch (err) {
    next(err);
  }
}

export function createOrderController(req: Request, res: Response, next: NextFunction) {
  try {
    const order = createOrderService(req.body, req.user!);
    sendSuccess(res, order, 'Sales order created and stock reserved', 201);
  } catch (err) {
    next(err);
  }
}

export function updateOrderStatusController(req: Request, res: Response, next: NextFunction) {
  try {
    const order = updateOrderStatusService(String(req.params.id), req.body.status, req.user!);
    sendSuccess(res, order, `Order status updated to ${req.body.status}`);
  } catch (err) {
    next(err);
  }
}
