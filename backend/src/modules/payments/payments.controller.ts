import { Request, Response, NextFunction } from 'express';
import {
  getOverdueInvoicesService,
  listPaymentsService,
  recordPaymentService,
  recordRefundService,
} from './payments.service';
import { sendSuccess } from '../../utils/response';
import { buildPaymentReceiptPdf } from './receipt.service';

export function listPaymentsController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, listPaymentsService(req.user!), 'Payments retrieved');
  } catch (err) {
    next(err);
  }
}

export function overduePaymentsController(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getOverdueInvoicesService(), 'Overdue invoices retrieved');
  } catch (err) {
    next(err);
  }
}

export function recordPaymentController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, recordPaymentService(req.body, req.user!), 'Payment recorded successfully', 201);
  } catch (err) {
    next(err);
  }
}

export function recordRefundController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, recordRefundService(req.body, req.user!), 'Refund processed successfully', 201);
  } catch (err) {
    next(err);
  }
}

export async function paymentReceiptController(req: Request, res: Response, next: NextFunction) {
  try {
    const pdf = await buildPaymentReceiptPdf(String(req.params.id));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="E26_Trade_Receipt_${String(req.params.id)}.pdf"`);
    res.send(pdf);
  } catch (err) {
    next(err);
  }
}
