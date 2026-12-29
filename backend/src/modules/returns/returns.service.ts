import { store } from '../../mock-data/store';
import { AuthPayload, CreditNote, ReturnItem, ReturnRequest } from '../../types';
import { AppError } from '../../utils/errors';
import { generateDocNumber, generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';
import { getOrCreateInventoryRecord, recordMovement } from '../inventory/inventory.service';

export function listReturnsService(actor: AuthPayload) {
  if (actor.role === 'DEALER') {
    return {
      returns: store.returns.filter((r) => r.dealerId === actor.dealerId),
      creditNotes: store.creditNotes.filter((c) => c.dealerId === actor.dealerId),
    };
  }
  return {
    returns: store.returns,
    creditNotes: store.creditNotes,
  };
}

export function createReturnService(
  input: { orderId: string; items: { productId: string; quantity: number; reason: string }[] },
  actor: AuthPayload
) {
  const order = store.orders.find((o) => o.id === input.orderId);
  if (!order) throw new AppError('Sales order not found.', 404);

  if (actor.role === 'DEALER' && order.dealerId !== actor.dealerId) {
    throw new AppError('Forbidden: you can only request returns for your own orders.', 403);
  }

  if (order.status !== 'DISPATCHED' && order.status !== 'DELIVERED') {
    throw new AppError('Returns can only be requested for DISPATCHED or DELIVERED orders.', 400);
  }

  const returnItems: ReturnItem[] = [];
  let totalReturnAmount = 0;

  for (const reqItem of input.items) {
    const orderLine = order.items.find((li) => li.productId === reqItem.productId);
    if (!orderLine) {
      throw new AppError(`Product '${reqItem.productId}' was not part of order ${order.orderNumber}.`, 400);
    }
    const alreadyReturnedQty = store.returns
      .filter((r) => r.orderId === order.id && r.status !== 'REJECTED')
      .reduce(
        (sum, r) =>
          sum +
          r.items
            .filter((ri) => ri.productId === reqItem.productId)
            .reduce((lineSum, ri) => lineSum + ri.quantity, 0),
        0
      );
    const remainingReturnable = orderLine.quantity - alreadyReturnedQty;
    if (reqItem.quantity > remainingReturnable) {
      throw new AppError(
        `Return quantity (${reqItem.quantity}) exceeds remaining returnable quantity (${Math.max(0, remainingReturnable)}) for ${orderLine.productName}.`,
        400
      );
    }
    const lineValue = Number((orderLine.appliedUnitPrice * reqItem.quantity).toFixed(2));
    totalReturnAmount = Number((totalReturnAmount + lineValue).toFixed(2));
    returnItems.push({
      productId: reqItem.productId,
      quantity: reqItem.quantity,
      unitPrice: orderLine.appliedUnitPrice,
      reason: reqItem.reason,
    });
  }

  const now = new Date().toISOString();
  const ret: ReturnRequest = {
    id: generateId('RET'),
    returnNumber: generateDocNumber('RET'),
    orderId: order.id,
    dealerId: order.dealerId,
    warehouseId: order.warehouseId,
    items: returnItems,
    totalReturnAmount,
    status: 'REQUESTED',
    createdAt: now,
    updatedAt: now,
  };

  store.returns.unshift(ret);
  logActivity(actor.userId, actor.role, 'CREATE_RETURN', 'Return', ret.id, `Created ${ret.returnNumber}`);
  return ret;
}

export function reviewReturnService(
  id: string,
  decision: 'APPROVED' | 'REJECTED',
  actor: AuthPayload
) {
  const ret = store.returns.find((r) => r.id === id);
  if (!ret) throw new AppError('Return request not found.', 404);
  if (ret.status !== 'REQUESTED') {
    throw new AppError(`Return request is already ${ret.status}.`, 400);
  }

  const now = new Date().toISOString();
  ret.status = decision;
  ret.reviewedBy = actor.userId;
  ret.updatedAt = now;

  let creditNote: CreditNote | undefined;
  if (decision === 'APPROVED') {
    // 1. Restock returned items into warehouse inventory
    for (const item of ret.items) {
      const rec = getOrCreateInventoryRecord(item.productId, ret.warehouseId);
      rec.onHandQty += item.quantity;
      rec.updatedAt = now;

      recordMovement({
        productId: item.productId,
        warehouseId: ret.warehouseId,
        type: 'RETURN_RESTOCK',
        quantity: item.quantity,
        referenceId: ret.returnNumber,
        reason: item.reason,
        performedBy: actor.userId,
      });
    }

    // 2. Generate Credit Note
    creditNote = {
      id: generateId('CN'),
      creditNoteNumber: generateDocNumber('CN'),
      returnId: ret.id,
      dealerId: ret.dealerId,
      amount: ret.totalReturnAmount,
      status: 'ISSUED',
      createdAt: now,
    };
    ret.creditNoteId = creditNote.id;
    store.creditNotes.unshift(creditNote);

    // 3. Reduce dealer outstanding balance
    const dealer = store.dealers.find((d) => d.id === ret.dealerId);
    if (dealer) {
      dealer.outstandingBalance = Math.max(
        0,
        Number((dealer.outstandingBalance - creditNote.amount).toFixed(2))
      );
      dealer.updatedAt = now;
    }
  }

  logActivity(actor.userId, actor.role, 'REVIEW_RETURN', 'Return', ret.id, `Decision → ${decision}`);
  return { returnRequest: ret, creditNote };
}
