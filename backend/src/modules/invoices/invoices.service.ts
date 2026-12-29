import { store } from '../../mock-data/store';
import { AuthPayload, Invoice, InvoiceStatus } from '../../types';
import { AppError } from '../../utils/errors';
import { generateDocNumber, generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';

export function listInvoicesService(actor: AuthPayload, status?: string) {
  let list = store.invoices;
  if (actor.role === 'DEALER') {
    list = list.filter((i) => i.dealerId === actor.dealerId);
  }
  if (status) {
    list = list.filter((i) => i.status === status);
  }
  return list;
}

export function getInvoiceByIdService(id: string, actor: AuthPayload) {
  const inv = store.invoices.find((i) => i.id === id);
  if (!inv) throw new AppError('Invoice not found.', 404);
  if (actor.role === 'DEALER' && inv.dealerId !== actor.dealerId) {
    throw new AppError('Forbidden: you can only view your own invoices.', 403);
  }
  return inv;
}

export function createInvoiceService(
  input: { orderId: string; dueDays: number },
  actor: AuthPayload
) {
  const order = store.orders.find((o) => o.id === input.orderId);
  if (!order) throw new AppError('Sales order not found.', 404);
  if (order.status !== 'DISPATCHED' && order.status !== 'DELIVERED') {
    throw new AppError(
      `Cannot generate invoice before dispatch. Current order status: ${order.status}`,
      400
    );
  }

  const existing = store.invoices.find((i) => i.orderId === order.id);
  if (existing) {
    throw new AppError(`Invoice ${existing.invoiceNumber} already exists for this order.`, 409);
  }

  const dealer = store.dealers.find((d) => d.id === order.dealerId);
  if (!dealer) throw new AppError('Dealer not found.', 404);

  const now = new Date();
  const due = new Date(now.getTime() + input.dueDays * 86400000);
  const nowIso = now.toISOString();

  const invoice: Invoice = {
    id: generateId('INV'),
    invoiceNumber: generateDocNumber('INV'),
    orderId: order.id,
    orderNumber: order.orderNumber,
    dealerId: dealer.id,
    dealerName: dealer.name,
    subtotal: Number((order.subtotal - order.promoDiscountAmount).toFixed(2)),
    taxAmount: order.taxTotal,
    totalAmount: order.totalAmount,
    paidAmount: 0,
    outstandingAmount: order.totalAmount,
    issueDate: nowIso.slice(0, 10),
    dueDate: due.toISOString().slice(0, 10),
    status: 'UNPAID',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  dealer.outstandingBalance = Number((dealer.outstandingBalance + invoice.totalAmount).toFixed(2));
  dealer.updatedAt = nowIso;

  store.invoices.unshift(invoice);
  logActivity(
    actor.userId,
    actor.role,
    'CREATE_INVOICE',
    'Invoice',
    invoice.id,
    `Generated ${invoice.invoiceNumber} for ${order.orderNumber} (${invoice.totalAmount})`
  );
  return invoice;
}

export function updateInvoiceStatusService(id: string, status: InvoiceStatus, actor: AuthPayload) {
  const inv = getInvoiceByIdService(id, actor);
  if (status === 'PAID' && inv.outstandingAmount > 0) {
    throw new AppError('Record a payment via /api/payments to mark an invoice as PAID.', 400);
  }
  if (status === 'PARTIAL' && (inv.paidAmount <= 0 || inv.outstandingAmount <= 0)) {
    throw new AppError('PARTIAL status requires a recorded partial payment.', 400);
  }
  if (status === 'UNPAID' && inv.paidAmount > 0) {
    throw new AppError('Cannot mark an invoice with recorded payments as UNPAID.', 400);
  }
  inv.status = status;
  inv.updatedAt = new Date().toISOString();
  logActivity(actor.userId, actor.role, 'UPDATE_INVOICE_STATUS', 'Invoice', inv.id, `Status → ${status}`);
  return inv;
}
