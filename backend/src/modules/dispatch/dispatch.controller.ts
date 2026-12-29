import { Request, Response, NextFunction } from 'express';
import {
  createDispatchService,
  getDispatchByIdService,
  listDispatchesService,
  updateDispatchStatusService,
} from './dispatch.service';
import { sendSuccess } from '../../utils/response';

export function listDispatchesController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listDispatchesService(req.user!), 'Dispatches retrieved');
  } catch (err) {
    next(err);
  }
}

export function getDispatchController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getDispatchByIdService(String(req.params.id), req.user!), 'Dispatch retrieved');
  } catch (err) {
    next(err);
  }
}

export function createDispatchController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, createDispatchService(req.body, req.user!), 'Dispatch challan created & stock deducted', 201);
  } catch (err) {
    next(err);
  }
}

export function updateDispatchStatusController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(
      res,
      updateDispatchStatusService(
        String(req.params.id),
        req.body.status,
        req.body.failureReason,
        req.user!
      ),
      `Dispatch status updated to ${req.body.status}`
    );
  } catch (err) {
    next(err);
  }
}
