import { Request, Response, NextFunction } from 'express';
import { createOperationService, listOperationsService, updateOperationService } from './operations.service';
import { sendSuccess } from '../../utils/response';

export async function listOperationsController(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await listOperationsService(req.user!, String(req.query.type || '') || undefined, String(req.query.status || '') || undefined), 'Operations retrieved'); } catch (err) { next(err); }
}

export async function createOperationController(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await createOperationService(req.body, req.user!), 'Operation created', 201); } catch (err) { next(err); }
}

export async function updateOperationController(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await updateOperationService(String(req.params.id), req.body, req.user!), 'Operation updated'); } catch (err) { next(err); }
}
