import { prisma } from '../../config/prisma';
import { AuthPayload } from '../../types';
import { AppError } from '../../utils/errors';
import { generateDocNumber, generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';
import { getOrCreateInventoryRecord, recordMovement } from '../inventory/inventory.service';
import { createOrderService } from '../orders/orders.service';
import { store } from '../../mock-data/store';
import { syncOperationIntoCache } from './operations.cache';

const allowedRoles = ['ADMIN', 'SALES', 'INVENTORY', 'FINANCE'];

function toOperation(row: any) {
  return {
    id: row.id,
    operationType: row.operation_type,
    referenceId: row.reference_id ?? undefined,
    status: row.status,
    ownerId: row.owner_id ?? undefined,
    territory: row.territory ?? undefined,
    payload: row.payload || {},
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function isOrderOperation(operationType: string) {
  return operationType === 'BULK_ORDER' || operationType === 'RETAILER_SELF_ORDER';
}

async function syncLinkedOrderStatus(row: any) {
  const payload = (row.payload || {}) as Record<string, unknown>;
  let nextStatus: string | undefined;

  if (isOrderOperation(row.operation_type)) {
    const orderId = typeof payload.orderId === 'string' ? payload.orderId : undefined;
    const order = orderId ? store.orders.find((item) => item.id === orderId) : undefined;
    nextStatus = order?.status;
  } else if (row.operation_type === 'PICKING_LIST') {
    const orderId = typeof payload.orderId === 'string' ? payload.orderId : undefined;
    const allocation = orderId ? store.stockAllocations.find((item) => item.orderId === orderId) : undefined;
    nextStatus = allocation?.pickingStatus === 'PICKED' ? 'PICKED' : allocation?.pickingStatus === 'PACKED' ? 'PACKED' : 'OPEN';
  } else if (row.operation_type === 'QUANTITY_OFFER') {
    const today = new Date().toISOString().slice(0, 10);
    const validFrom = typeof payload.validFrom === 'string' ? payload.validFrom : today;
    const validTo = typeof payload.validTo === 'string' ? payload.validTo : '2099-12-31';
    nextStatus = today < validFrom ? 'SCHEDULED' : today > validTo ? 'EXPIRED' : 'ACTIVE';
  } else if (row.operation_type === 'SALES_TARGET') {
    const period = typeof payload.period === 'string' ? payload.period : '';
    const currentPeriod = new Date().toISOString().slice(0, 7);
    nextStatus = period && period < currentPeriod ? 'COMPLETED' : 'ACTIVE';
  } else if (row.operation_type === 'SALES_TERRITORY' || row.operation_type === 'SALES_COMMISSION') {
    nextStatus = 'ACTIVE';
  } else if (row.status === 'COMPLETED' || row.status === 'CANCELLED') {
    nextStatus = row.status;
  } else {
    nextStatus = 'OPEN';
  }

  if (!nextStatus || row.status === nextStatus) return row;

  const updated = await prisma.core_operations.update({
    where: { id: row.id },
    data: { status: nextStatus, updated_at: new Date() },
  });
  return updated;
}

function resolveDealerIdForOrder(partyId: string): { dealerId: string; retailerName?: string } {
  const dealer = store.dealers.find((d) => d.id === partyId);
  if (dealer) return { dealerId: dealer.id };

  const retailer = store.retailers.find((r) => r.id === partyId);
  if (retailer) {
    if (!retailer.linkedDealerId) {
      throw new AppError(
        `Retailer '${retailer.storeName}' must be linked to a Dealer before placing a self-order.`,
        400
      );
    }
    return { dealerId: retailer.linkedDealerId, retailerName: retailer.storeName };
  }
  throw new AppError(`Dealer or retailer '${partyId}' was not found.`, 404);
}

export async function listOperationsService(actor: AuthPayload, type?: string, status?: string) {
  if (!allowedRoles.includes(actor.role)) throw new AppError('Forbidden.', 403);
  const rows = await prisma.core_operations.findMany({
    where: { ...(type ? { operation_type: type } : {}), ...(status ? { status } : {}) },
    orderBy: { created_at: 'desc' },
  });
  const synchronizedRows = [];
  for (const row of rows) synchronizedRows.push(await syncLinkedOrderStatus(row));
  return synchronizedRows.map(toOperation);
}

export async function createOperationService(input: any, actor: AuthPayload) {
  if (!allowedRoles.includes(actor.role)) throw new AppError('Forbidden.', 403);
  const payload = { ...(input.payload as Record<string, unknown>) };
  const idFields: Array<[string, unknown, string]> = [
    ['productId', payload.productId, 'Product'], ['supplierId', payload.supplierId, 'Supplier'],
    ['warehouseId', payload.warehouseId, 'Warehouse'], ['partyId', payload.partyId, 'Dealer or retailer'],
    ['ownerId', payload.ownerId || input.ownerId, 'Owner'],
  ];
  for (const [field, value, label] of idFields) {
    if (!value) continue;
    const valStr = String(value).trim();
    if (field === 'productId') {
      const matched = store.products.find(
        (item) => item.id === valStr || item.sku.toLowerCase() === valStr.toLowerCase()
      );
      if (!matched) throw new AppError(`${label} '${valStr}' was not found.`, 404);
      payload.productId = matched.id;
      continue;
    }
    const found = field === 'supplierId' ? store.suppliers.some((item) => item.id === valStr)
      : field === 'warehouseId' ? store.warehouses.some((item) => item.id === valStr)
        : field === 'partyId' ? store.dealers.some((item) => item.id === valStr) || store.retailers.some((item) => item.id === valStr)
          : store.users.some((item) => item.id === valStr);
    if (!found) throw new AppError(`${label} '${valStr}' was not found.`, 404);
  }

  let linkedReferenceId: string | null = input.referenceId ?? null;

  if (input.operationType === 'PURCHASE_ORDER') {
    const productId = String(payload.productId || '');
    const warehouseId = String(payload.warehouseId || '');
    const supplierId = typeof payload.supplierId === 'string' ? payload.supplierId : undefined;
    const quantity = Number(payload.quantity || 0);
    const unitCost = Number(payload.unitCost || 0);
    if (quantity <= 0) throw new AppError('Purchase order quantity must be greater than zero.', 400);

    const inventory = getOrCreateInventoryRecord(productId, warehouseId);
    inventory.onHandQty += Math.floor(quantity);
    inventory.updatedAt = new Date().toISOString();
    const receiptReference = String(input.referenceId || generateDocNumber('PO'));
    recordMovement({
      productId,
      warehouseId,
      type: 'GOODS_RECEIPT',
      quantity: Math.floor(quantity),
      referenceId: receiptReference,
      reason: 'Purchase order received automatically',
      performedBy: actor.userId,
    });

    if (supplierId && unitCost > 0) {
      const supplier = store.suppliers.find((s) => s.id === supplierId);
      if (supplier) {
        supplier.purchaseHistory.unshift({
          id: generateId('PO'),
          poNumber: receiptReference,
          productId,
          quantity: Math.floor(quantity),
          unitCost,
          totalCost: Number((quantity * unitCost).toFixed(2)),
          date: new Date().toISOString().slice(0, 10),
          status: 'Received',
        });
        supplier.updatedAt = new Date().toISOString();
      }
    }
    input.status = 'COMPLETED';
  }

  // Bulk Orders & Retailer Self-Orders create a REAL Sales Order (reserving stock, enforcing credit limit & overdue checks, applying dealer pricing & quantity offers)
  if (input.operationType === 'BULK_ORDER' || input.operationType === 'RETAILER_SELF_ORDER') {
    const partyId = String(payload.partyId || '');
    const productId = String(payload.productId || '');
    const quantity = Number(payload.quantity || 0);
    const warehouseId = typeof payload.warehouseId === 'string' && payload.warehouseId.trim()
      ? payload.warehouseId.trim()
      : store.warehouses[0]?.id || 'WH-1001';

    const { dealerId, retailerName } = resolveDealerIdForOrder(partyId);
    const createdOrder = createOrderService(
      {
        dealerId,
        warehouseId,
        promoCode: typeof payload.code === 'string' && payload.code.trim() ? payload.code.trim() : undefined,
        notes: [
          input.operationType === 'BULK_ORDER' ? 'Bulk Order' : `Retailer Self-Order${retailerName ? ` (${retailerName})` : ''}`,
          typeof payload.notes === 'string' ? payload.notes : '',
        ].filter(Boolean).join(' — '),
        items: [{ productId, quantity: Math.floor(quantity) }],
      },
      actor
    );
    linkedReferenceId = createdOrder.orderNumber;
    payload.orderId = createdOrder.id;
    payload.orderNumber = createdOrder.orderNumber;
    payload.warehouseId = warehouseId;
    payload.orderTotal = createdOrder.totalAmount;
    input.status = createdOrder.status;
  }

  const now = new Date();
  const row = await prisma.core_operations.create({
    data: {
      id: generateId('OPS'),
      operation_type: input.operationType,
      reference_id: linkedReferenceId,
      status: input.status,
      owner_id: input.ownerId ?? actor.userId,
      territory: input.territory ?? null,
      payload: payload as any,
      created_at: now,
      updated_at: now,
    },
  });

  if (input.operationType === 'QUANTITY_OFFER') {
    const today = new Date().toISOString().slice(0, 10);
    const code = String(payload.code || generateDocNumber('OFFER')).trim().toUpperCase();
    if (!store.promotions.some((p) => p.code.toUpperCase() === code)) {
      store.promotions.unshift({
        id: generateId('PROMO'),
        code,
        name: String(payload.name || 'Quantity offer'),
        discountPercent: Number(payload.discountPercent),
        minOrderAmount: 0,
        validFrom: String(payload.validFrom || today),
        validTo: String(payload.validTo || '2099-12-31'),
        active: true,
      });
    }
  }

  const synchronizedRow = await syncLinkedOrderStatus(row);
  syncOperationIntoCache(synchronizedRow);
  logActivity(actor.userId, actor.role, `CREATE_${input.operationType}`, 'CoreOperation', row.id, `Created ${input.operationType}${linkedReferenceId ? ` (${linkedReferenceId})` : ''}`);
  return toOperation(synchronizedRow);
}

export async function updateOperationService(id: string, input: any, actor: AuthPayload) {
  if (!allowedRoles.includes(actor.role)) throw new AppError('Forbidden.', 403);
  const existing = await prisma.core_operations.findUnique({ where: { id } });
  if (!existing) throw new AppError('Operation not found.', 404);
  if (isOrderOperation(existing.operation_type)) {
    throw new AppError('Bulk and retailer self-order statuses are updated automatically from the linked sales order.', 400);
  }
  if (existing.status === 'COMPLETED' && input.status === 'COMPLETED') {
    throw new AppError('Operation is already COMPLETED.', 400);
  }

  const payload = { ...((input.payload || existing.payload || {}) as Record<string, unknown>) };
  const productId = typeof payload.productId === 'string' ? payload.productId : undefined;
  const warehouseId = typeof payload.warehouseId === 'string' ? payload.warehouseId : undefined;
  const supplierId = typeof payload.supplierId === 'string' ? payload.supplierId : undefined;
  const quantity = typeof payload.quantity === 'number' ? payload.quantity : Number(payload.quantity || 0);
  const unitCost = typeof payload.unitCost === 'number' ? payload.unitCost : Number(payload.unitCost || 0);

  if (input.status === 'COMPLETED' && productId && warehouseId && quantity > 0) {
    if (existing.operation_type === 'PURCHASE_ORDER') {
      const inventory = getOrCreateInventoryRecord(productId, warehouseId);
      inventory.onHandQty += quantity;
      inventory.updatedAt = new Date().toISOString();
      recordMovement({ productId, warehouseId, type: 'GOODS_RECEIPT', quantity, referenceId: id, reason: 'Completed purchase order', performedBy: actor.userId });

      // Keep supplier purchase history in sync when unitCost is provided
      if (supplierId && unitCost > 0) {
        const supplier = store.suppliers.find((s) => s.id === supplierId);
        if (supplier) {
          supplier.purchaseHistory.unshift({
            id: generateId('PO'),
            poNumber: existing.reference_id || generateDocNumber('PO'),
            productId,
            quantity,
            unitCost,
            totalCost: Number((quantity * unitCost).toFixed(2)),
            date: new Date().toISOString().slice(0, 10),
            status: 'Received',
          });
          supplier.updatedAt = new Date().toISOString();
        }
      }
    }
    if (existing.operation_type === 'PURCHASE_RETURN') {
      const inventory = getOrCreateInventoryRecord(productId, warehouseId);
      const available = Math.max(0, inventory.onHandQty - inventory.reservedQty);
      if (available < quantity) {
        throw new AppError(`Purchase return exceeds available unreserved stock (${available}).`, 400);
      }
      inventory.onHandQty -= quantity;
      inventory.updatedAt = new Date().toISOString();
      recordMovement({ productId, warehouseId, type: 'ADJUSTMENT', quantity: -quantity, referenceId: id, reason: 'Completed purchase return', performedBy: actor.userId });
    }
  }

  if (input.status === 'COMPLETED' && existing.operation_type === 'PICKING_LIST') {
    const orderId = typeof payload.orderId === 'string' ? payload.orderId : undefined;
    const allocation = orderId ? store.stockAllocations.find((item) => item.orderId === orderId) : undefined;
    if (allocation) {
      allocation.pickingStatus = 'PICKED';
      allocation.assignedTo = actor.userId;
      allocation.updatedAt = new Date().toISOString();
    }
  }

  const row = await prisma.core_operations.update({
    where: { id },
    data: { status: input.status, payload: payload as any, updated_at: new Date() },
  });
  syncOperationIntoCache(row);
  logActivity(actor.userId, actor.role, `UPDATE_${existing.operation_type}`, 'CoreOperation', id, `Status → ${input.status}`);
  return toOperation(row);
}
