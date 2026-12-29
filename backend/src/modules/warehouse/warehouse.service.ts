import { store } from '../../mock-data/store';
import { AuthPayload, GoodsReceipt, StockAllocation, Warehouse } from '../../types';
import { AppError } from '../../utils/errors';
import { generateDocNumber, generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';
import { getOrCreateInventoryRecord, recordMovement } from '../inventory/inventory.service';

export function listWarehousesService() {
  return store.warehouses;
}

export function createWarehouseService(
  input: Omit<Warehouse, 'id' | 'status' | 'createdAt'>,
  actor: AuthPayload
) {
  if (store.warehouses.some((w) => w.code.toLowerCase() === input.code.trim().toLowerCase())) {
    throw new AppError(`Warehouse code '${input.code}' already exists.`, 409);
  }
  const wh: Warehouse = {
    id: generateId('WH'),
    ...input,
    code: input.code.trim().toUpperCase(),
    status: 'Active',
    createdAt: new Date().toISOString(),
  };
  store.warehouses.push(wh);
  logActivity(actor.userId, actor.role, 'CREATE_WAREHOUSE', 'Warehouse', wh.id, `Created ${wh.name}`);
  return wh;
}

export function receiveGoodsService(
  input: { warehouseId: string; supplierId?: string; items: { productId: string; quantity: number }[] },
  actor: AuthPayload
) {
  const wh = store.warehouses.find((w) => w.id === input.warehouseId);
  if (!wh) throw new AppError('Warehouse not found.', 404);

  if (input.supplierId && !store.suppliers.some((s) => s.id === input.supplierId)) {
    throw new AppError(`Supplier '${input.supplierId}' not found.`, 404);
  }

  for (const item of input.items) {
    const product = store.products.find((p) => p.id === item.productId);
    if (!product) throw new AppError(`Product '${item.productId}' not found.`, 404);
  }

  const grn: GoodsReceipt = {
    id: generateId('GRN'),
    grnNumber: generateDocNumber('GRN'),
    warehouseId: input.warehouseId,
    supplierId: input.supplierId,
    items: input.items,
    receivedBy: actor.userId,
    createdAt: new Date().toISOString(),
  };

  for (const item of input.items) {
    const rec = getOrCreateInventoryRecord(item.productId, input.warehouseId);
    rec.onHandQty += item.quantity;
    rec.updatedAt = new Date().toISOString();

    recordMovement({
      productId: item.productId,
      warehouseId: input.warehouseId,
      type: 'GOODS_RECEIPT',
      quantity: item.quantity,
      referenceId: grn.grnNumber,
      reason: 'Warehouse goods receipt',
      performedBy: actor.userId,
    });
  }

  store.goodsReceipts.unshift(grn);
  logActivity(actor.userId, actor.role, 'GOODS_RECEIPT', 'Warehouse', grn.id, `Recorded ${grn.grnNumber}`);
  return grn;
}

export function updateAllocationService(
  input: { orderId: string; warehouseId: string; pickingStatus: StockAllocation['pickingStatus'] },
  actor: AuthPayload
) {
  const order = store.orders.find((o) => o.id === input.orderId);
  if (!order) throw new AppError('Sales order not found.', 404);

  let alloc = store.stockAllocations.find((a) => a.orderId === input.orderId);
  if (!alloc) {
    alloc = {
      id: generateId('ALLOC'),
      orderId: input.orderId,
      warehouseId: input.warehouseId,
      pickingStatus: input.pickingStatus,
      assignedTo: actor.userId,
      updatedAt: new Date().toISOString(),
    };
    store.stockAllocations.unshift(alloc);
  } else {
    alloc.pickingStatus = input.pickingStatus;
    alloc.updatedAt = new Date().toISOString();
  }

  if (input.pickingStatus === 'PICKED' || input.pickingStatus === 'PACKED') {
    if (order.status === 'APPROVED') {
      order.status = 'PROCESSING';
      order.updatedAt = new Date().toISOString();
    }
  }

  logActivity(actor.userId, actor.role, 'UPDATE_ALLOCATION', 'Order', order.id, `Picking status: ${input.pickingStatus}`);
  return alloc;
}

export function updateWarehouseService(
  id: string,
  updates: Partial<Pick<Warehouse, 'code' | 'name' | 'location' | 'managerName' | 'capacityUnits' | 'status'>>,
  actor: AuthPayload
) {
  const wh = store.warehouses.find((w) => w.id === id);
  if (!wh) throw new AppError('Warehouse not found.', 404);
  if (updates.code) {
    const dup = store.warehouses.some((w) => w.id !== id && w.code.toLowerCase() === updates.code!.trim().toLowerCase());
    if (dup) throw new AppError(`Warehouse code '${updates.code}' already exists.`, 409);
  }
  Object.assign(wh, {
    ...updates,
    ...(updates.code ? { code: updates.code.trim().toUpperCase() } : {}),
  });
  logActivity(actor.userId, actor.role, 'UPDATE_WAREHOUSE', 'Warehouse', wh.id, `Updated warehouse ${wh.name}`);
  return wh;
}

export function deleteWarehouseService(id: string, actor: AuthPayload) {
  const idx = store.warehouses.findIndex((w) => w.id === id);
  if (idx === -1) throw new AppError('Warehouse not found.', 404);
  const hasStock = store.inventory.some((i) => i.warehouseId === id && (i.onHandQty > 0 || i.reservedQty > 0));
  if (hasStock) throw new AppError('Cannot delete a warehouse that still holds inventory stock.', 400);
  const hasOrders = store.orders.some((o) => o.warehouseId === id && o.status !== 'CANCELLED' && o.status !== 'REJECTED');
  if (hasOrders) throw new AppError('Cannot delete a warehouse referenced by active orders.', 400);
  const [removed] = store.warehouses.splice(idx, 1);
  logActivity(actor.userId, actor.role, 'DELETE_WAREHOUSE', 'Warehouse', id, `Deleted warehouse ${removed.name}`);
}

export function listAllocationsService() {
  return store.stockAllocations;
}
