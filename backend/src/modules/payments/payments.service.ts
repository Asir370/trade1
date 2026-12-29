import { store } from '../../mock-data/store';
import { AuthPayload, Payment } from '../../types';
import { AppError } from '../../utils/errors';
import { generateDocNumber, generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';

export function listPaymentsService(actor: AuthPayload) {
  if (actor.role === 'DEALER') {
    return store.payments.filter((p) => p.dealerId === actor.dealerId);
  }
  return store.payments;
}

export function getOverdueInvoicesService() {
  const today = new Date().toISOString().slice(0, 10);
  return store.invoices.filter(
    (inv) => inv.outstandingAmount > 0 && (inv.status === 'OVERDUE' || inv.dueDate < today)
  );
}

export function recordPaymentService(
  input: {
    invoiceId: string;
    amount: number;
    method: Payment['method'];
    reference?: string;
  },
  actor: AuthPayload
) {
  const invoice = store.invoices.find((i) => i.id === input.invoiceId);
  if (!invoice) throw new AppError('Invoice not found.', 404);

  if (invoice.outstandingAmount <= 0) {
    throw new AppError(`Invoice ${invoice.invoiceNumber} is already fully paid.`, 400);
  }

  if (input.amount > invoice.outstandingAmount) {
    throw new AppError(
      `Payment (${input.amount}) exceeds outstanding balance (${invoice.outstandingAmount}).`,
      400
    );
  }

  const now = new Date().toISOString();
  const payment: Payment = {
    id: generateId('PAY'),
    receiptNumber: generateDocNumber('RCPT'),
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    dealerId: invoice.dealerId,
    amount: Number(input.amount.toFixed(2)),
    method: input.method,
    type: 'PAYMENT',
    reference: input.reference,
    recordedBy: actor.userId,
    createdAt: now,
  };

  invoice.paidAmount = Number((invoice.paidAmount + payment.amount).toFixed(2));
  invoice.outstandingAmount = Number((invoice.totalAmount - invoice.paidAmount).toFixed(2));
  invoice.status = invoice.outstandingAmount === 0 ? 'PAID' : 'PARTIAL';
  invoice.updatedAt = now;

  const dealer = store.dealers.find((d) => d.id === invoice.dealerId);
  if (dealer) {
    dealer.outstandingBalance = Math.max(
      0,
      Number((dealer.outstandingBalance - payment.amount).toFixed(2))
    );
    dealer.updatedAt = now;
  }

  store.payments.unshift(payment);
  logActivity(
    actor.userId,
    actor.role,
    'RECORD_PAYMENT',
    'Payment',
    payment.id,
    `Recorded ${payment.amount} for ${invoice.invoiceNumber} (Remaining: ${invoice.outstandingAmount})`
  );

  return { payment, invoice };
}

export function recordRefundService(
  input: {
    invoiceId: string;
    amount: number;
    method: Payment['method'];
    reference?: string;
  },
  actor: AuthPayload
) {
  const invoice = store.invoices.find((i) => i.id === input.invoiceId);
  if (!invoice) throw new AppError('Invoice not found.', 404);
  if (input.amount > invoice.paidAmount) {
    throw new AppError(
      `Refund (${input.amount}) cannot exceed paid amount (${invoice.paidAmount}).`,
      400
    );
  }

  const now = new Date().toISOString();
  const refund: Payment = {
    id: generateId('PAY'),
    receiptNumber: generateDocNumber('RFND'),
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    dealerId: invoice.dealerId,
    amount: Number(input.amount.toFixed(2)),
    method: input.method,
    type: 'REFUND',
    reference: input.reference,
    recordedBy: actor.userId,
    createdAt: now,
  };

  invoice.paidAmount = Number((invoice.paidAmount - refund.amount).toFixed(2));
  invoice.outstandingAmount = Number((invoice.totalAmount - invoice.paidAmount).toFixed(2));
  invoice.status = invoice.paidAmount === 0 ? 'UNPAID' : 'PARTIAL';
  invoice.updatedAt = now;

  const dealer = store.dealers.find((d) => d.id === invoice.dealerId);
  if (dealer) {
    dealer.outstandingBalance = Number((dealer.outstandingBalance + refund.amount).toFixed(2));
    dealer.updatedAt = now;
  }

  store.payments.unshift(refund);
  logActivity(
    actor.userId,
    actor.role,
    'RECORD_REFUND',
    'Payment',
    refund.id,
    `Refunded ${refund.amount} against ${invoice.invoiceNumber}`
  );

  return { refund, invoice };
}
