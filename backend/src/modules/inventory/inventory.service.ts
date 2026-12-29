import { store } from '../../mock-data/store';
import { AuthPayload, InventoryRecord, StockMovement } from '../../types';
import { AppError } from '../../utils/errors';
import { generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';

export function getOrCreateInventoryRecord(productId: string, warehouseId: string): InventoryRecord {
  let rec = store.inventory.find((i) => i.productId === productId && i.warehouseId === warehouseId);
  if (!rec) {
    rec = {
      id: generateId('INV-REC'),
      productId,
      warehouseId,
      onHandQty: 0,
      reservedQty: 0,
      reorderLevel: 50,
      updatedAt: new Date().toISOString(),
    };
    store.inventory.push(rec);
  }
  return rec;
}

export function getAvailableQty(rec: InventoryRecord): number {
  return Math.max(0, rec.onHandQty - rec.reservedQty);
}

export function listInventoryService(warehouseId?: string) {
  return store.inventory
    .filter((i) => !warehouseId || i.warehouseId === warehouseId)
    .map((rec) => {
      const product = store.products.find((p) => p.id === rec.productId);
      const warehouse = store.warehouses.find((w) => w.id === rec.warehouseId);
      const availableQty = getAvailableQty(rec);
      return {
        ...rec,
        availableQty,
        isLowStock: availableQty <= rec.reorderLevel,
        sku: product?.sku,
        productName: product?.name,
        warehouseName: warehouse?.name,
      };
    });
}

export function getLowStockAlertsService() {
  return listInventoryService().filter((item) => item.isLowStock);
}

export function listStockMovementsService(productId?: string) {
  return store.stockMovements.filter((m) => !productId || m.productId === productId);
}

export function recordMovement(params: Omit<StockMovement, 'id' | 'createdAt'>): StockMovement {
  const mov: StockMovement = {
    id: generateId('MOV'),
    ...params,
    createdAt: new Date().toISOString(),
  };
  store.stockMovements.unshift(mov);
  return mov;
}

export function adjustStockService(
  input: { productId: string; warehouseId: string; quantityDelta: number; reason: string },
  actor: AuthPayload
) {
  const product = store.products.find((p) => p.id === input.productId);
  if (!product) throw new AppError('Product not found.', 404);
  const warehouse = store.warehouses.find((w) => w.id === input.warehouseId);
  if (!warehouse) throw new AppError('Warehouse not found.', 404);

  const rec = getOrCreateInventoryRecord(input.productId, input.warehouseId);
  const nextOnHand = rec.onHandQty + input.quantityDelta;
  if (nextOnHand < rec.reservedQty) {
    throw new AppError(
      `Cannot reduce stock below reserved quantity (${rec.reservedQty}).`,
      400
    );
  }

  rec.onHandQty = nextOnHand;
  rec.updatedAt = new Date().toISOString();

  recordMovement({
    productId: input.productId,
    warehouseId: input.warehouseId,
    type: 'ADJUSTMENT',
    quantity: input.quantityDelta,
    referenceId: rec.id,
    reason: input.reason,
    performedBy: actor.userId,
  });

  logActivity(
    actor.userId,
    actor.role,
    'ADJUST_STOCK',
    'Inventory',
    rec.id,
    `Adjusted ${product.sku} by ${input.quantityDelta} (${input.reason})`
  );

  return {
    ...rec,
    availableQty: getAvailableQty(rec),
  };
}

export function reserveStock(
  productId: string,
  warehouseId: string,
  qty: number,
  orderId: string,
  actorId: string
): void {
  const rec = getOrCreateInventoryRecord(productId, warehouseId);
  const available = getAvailableQty(rec);
  if (available < qty) {
    const product = store.products.find((p) => p.id === productId);
    throw new AppError(
      `Insufficient available stock for ${product?.name || productId}. Available: ${available}, Requested: ${qty}`,
      400
    );
  }
  rec.reservedQty += qty;
  rec.updatedAt = new Date().toISOString();

  recordMovement({
    productId,
    warehouseId,
    type: 'RESERVATION',
    quantity: qty,
    referenceId: orderId,
    reason: 'Reserved for sales order',
    performedBy: actorId,
  });
}

export function releaseReservedStock(
  productId: string,
  warehouseId: string,
  qty: number,
  orderId: string,
  actorId: string
): void {
  const rec = getOrCreateInventoryRecord(productId, warehouseId);
  const releaseQty = Math.min(rec.reservedQty, qty);
  if (releaseQty <= 0) return;

  rec.reservedQty -= releaseQty;
  rec.updatedAt = new Date().toISOString();

  recordMovement({
    productId,
    warehouseId,
    type: 'RELEASE_RESERVATION',
    quantity: releaseQty,
    referenceId: orderId,
    reason: 'Reservation released',
    performedBy: actorId,
  });
}

export function deductStockOnDispatch(
  productId: string,
  warehouseId: string,
  qty: number,
  dispatchId: string,
  actorId: string
): void {
  const rec = getOrCreateInventoryRecord(productId, warehouseId);
  if (rec.onHandQty < qty) {
    throw new AppError(`Insufficient on-hand stock for product ${productId} during dispatch.`, 400);
  }
  rec.onHandQty -= qty;
  rec.reservedQty = Math.max(0, rec.reservedQty - qty);
  rec.updatedAt = new Date().toISOString();

  recordMovement({
    productId,
    warehouseId,
    type: 'DISPATCH',
    quantity: -qty,
    referenceId: dispatchId,
    reason: 'Goods dispatched to dealer',
    performedBy: actorId,
  });
}
