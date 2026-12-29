import { Request, Response, NextFunction } from 'express';
import { createReturnService, listReturnsService, reviewReturnService } from './returns.service';
import { sendSuccess } from '../../utils/response';

export function listReturnsController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listReturnsService(req.user!), 'Returns & credit notes retrieved');
  } catch (err) {
    next(err);
  }
}

export function createReturnController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, createReturnService(req.body, req.user!), 'Return request created', 201);
  } catch (err) {
    next(err);
  }
}

export function reviewReturnController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(
      res,
      reviewReturnService(String(req.params.id), req.body.decision, req.user!),
      `Return ${req.body.decision.toLowerCase()}`
    );
  } catch (err) {
    next(err);
  }
}
