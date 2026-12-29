import { Request, Response, NextFunction } from 'express';
import {
  createInvoiceService,
  getInvoiceByIdService,
  listInvoicesService,
  updateInvoiceStatusService,
} from './invoices.service';
import { sendSuccess } from '../../utils/response';

export function listInvoicesController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(
      res,
      listInvoicesService(req.user!, req.query.status as string | undefined),
      'Invoices retrieved'
    );
  } catch (err) {
    next(err);
  }
}

export function getInvoiceController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getInvoiceByIdService(String(req.params.id), req.user!), 'Invoice retrieved');
  } catch (err) {
    next(err);
  }
}

export function createInvoiceController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, createInvoiceService(req.body, req.user!), 'Invoice generated', 201);
  } catch (err) {
    next(err);
  }
}

export function updateInvoiceStatusController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(
      res,
      updateInvoiceStatusService(String(req.params.id), req.body.status, req.user!),
      'Invoice status updated'
    );
  } catch (err) {
    next(err);
  }
}
