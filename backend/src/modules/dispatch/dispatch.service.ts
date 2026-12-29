import { store } from '../../mock-data/store';
import { AuthPayload, DispatchRecord, DispatchStatus } from '../../types';
import { AppError } from '../../utils/errors';
import { generateDocNumber, generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';
import { deductStockOnDispatch } from '../inventory/inventory.service';

export function listDispatchesService(actor: AuthPayload) {
  if (actor.role === 'DEALER') {
    return store.dispatches.filter((d) => d.dealerId === actor.dealerId);
  }
  return store.dispatches;
}

export function getDispatchByIdService(id: string, actor: AuthPayload) {
  const dispatch = store.dispatches.find((d) => d.id === id);
  if (!dispatch) throw new AppError('Dispatch record not found.', 404);
  if (actor.role === 'DEALER' && dispatch.dealerId !== actor.dealerId) {
    throw new AppError('Forbidden: you can only track your own deliveries.', 403);
  }
  return dispatch;
}

export function createDispatchService(
  input: {
    orderId: string;
    vehicleNumber: string;
    driverName: string;
    driverPhone: string;
  },
  actor: AuthPayload
) {
  const order = store.orders.find((o) => o.id === input.orderId);
  if (!order) throw new AppError('Sales order not found.', 404);

  if (order.status !== 'APPROVED' && order.status !== 'PROCESSING') {
    throw new AppError(
      `Order must be APPROVED or PROCESSING before dispatch. Current status: ${order.status}`,
      400
    );
  }

  const now = new Date().toISOString();
  const dispatchId = generateId('DSP');
  const dispatch: DispatchRecord = {
    id: dispatchId,
    challanNumber: generateDocNumber('DC'),
    orderId: order.id,
    orderNumber: order.orderNumber,
    dealerId: order.dealerId,
    warehouseId: order.warehouseId,
    vehicleNumber: input.vehicleNumber.trim().toUpperCase(),
    driverName: input.driverName.trim(),
    driverPhone: input.driverPhone.trim(),
    status: 'IN_TRANSIT',
    dispatchedAt: now,
    updatedAt: now,
  };

  // Stock decreases ONLY when goods are dispatched
  for (const item of order.items) {
    deductStockOnDispatch(item.productId, order.warehouseId, item.quantity, dispatchId, actor.userId);
  }

  order.status = 'DISPATCHED';
  order.stockReserved = false;
  order.updatedAt = now;

  store.dispatches.unshift(dispatch);
  logActivity(
    actor.userId,
    actor.role,
    'CREATE_DISPATCH',
    'Dispatch',
    dispatch.id,
    `Dispatched ${order.orderNumber} via ${dispatch.challanNumber}`
  );
  return dispatch;
}

export function updateDispatchStatusService(
  id: string,
  status: DispatchStatus,
  failureReason: string | undefined,
  actor: AuthPayload
) {
  const dispatch = getDispatchByIdService(id, actor);
  if (dispatch.status === 'DELIVERED') {
    throw new AppError('Cannot change status of a dispatch that is already DELIVERED.', 400);
  }
  if (status === 'FAILED' && !failureReason) {
    throw new AppError('failureReason is required when marking a delivery as FAILED.', 400);
  }

  const now = new Date().toISOString();
  dispatch.status = status;
  dispatch.updatedAt = now;
  if (status === 'FAILED') {
    dispatch.failureReason = failureReason;
  } else {
    dispatch.failureReason = undefined;
  }
  if (status === 'DELIVERED') {
    dispatch.deliveredAt = now;
    const order = store.orders.find((o) => o.id === dispatch.orderId);
    if (order) {
      order.status = 'DELIVERED';
      order.updatedAt = now;
    }
  }

  logActivity(actor.userId, actor.role, 'UPDATE_DISPATCH', 'Dispatch', dispatch.id, `Status → ${status}`);
  return dispatch;
}
