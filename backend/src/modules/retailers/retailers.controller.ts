import { Request, Response, NextFunction } from 'express';
import {
  createRetailerService,
  getRetailerByIdService,
  listRetailersService,
  updateRetailerService,
} from './retailers.service';
import { sendSuccess } from '../../utils/response';

export function listRetailersController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listRetailersService(req.user!), 'Retailers retrieved');
  } catch (err) {
    next(err);
  }
}

export function getRetailerController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getRetailerByIdService(String(req.params.id), req.user!), 'Retailer retrieved');
  } catch (err) {
    next(err);
  }
}

export function createRetailerController(req: Request, res: Response, next: NextFunction) {
  try {
    const retailer = createRetailerService(req.body, req.user!);
    sendSuccess(res, retailer, 'Retailer registered successfully', 201);
  } catch (err) {
    next(err);
  }
}

export function updateRetailerController(req: Request, res: Response, next: NextFunction) {
  try {
    const retailer = updateRetailerService(String(req.params.id), req.body, req.user!);
    sendSuccess(res, retailer, 'Retailer updated');
  } catch (err) {
    next(err);
  }
}
