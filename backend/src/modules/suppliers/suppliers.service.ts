import { store } from '../../mock-data/store';
import { AuthPayload, Supplier } from '../../types';
import { AppError } from '../../utils/errors';
import { generateDocNumber, generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';

export function listSuppliersService() {
  return store.suppliers;
}

export function getSupplierByIdService(id: string) {
  const supplier = store.suppliers.find((s) => s.id === id);
  if (!supplier) throw new AppError('Supplier not found.', 404);
  return supplier;
}

export function createSupplierService(
  input: Omit<Supplier, 'id' | 'purchaseHistory' | 'status' | 'createdAt' | 'updatedAt'>,
  actor: AuthPayload
) {
  const now = new Date().toISOString();
  const supplier: Supplier = {
    id: generateId('SUP'),
    ...input,
    purchaseHistory: [],
    status: 'Active',
    createdAt: now,
    updatedAt: now,
  };
  store.suppliers.unshift(supplier);
  logActivity(actor.userId, actor.role, 'CREATE_SUPPLIER', 'Supplier', supplier.id, `Added supplier ${supplier.name}`);
  return supplier;
}

export function updateSupplierService(id: string, updates: Partial<Supplier>, actor: AuthPayload) {
  const supplier = getSupplierByIdService(id);
  Object.assign(supplier, updates, { updatedAt: new Date().toISOString() });
  logActivity(actor.userId, actor.role, 'UPDATE_SUPPLIER', 'Supplier', id, `Updated supplier ${supplier.name}`);
  return supplier;
}

export function mapSupplierProductsService(id: string, productIds: string[], actor: AuthPayload) {
  const supplier = getSupplierByIdService(id);
  for (const pid of productIds) {
    if (!store.products.some((p) => p.id === pid)) {
      throw new AppError(`Product '${pid}' not found.`, 404);
    }
  }
  supplier.productIds = Array.from(new Set([...supplier.productIds, ...productIds]));
  supplier.updatedAt = new Date().toISOString();
  logActivity(actor.userId, actor.role, 'MAP_SUPPLIER_PRODUCTS', 'Supplier', id, `Mapped ${productIds.length} products`);
  return supplier;
}

export function recordSupplierPurchaseService(
  id: string,
  input: { productId: string; quantity: number; unitCost: number },
  actor: AuthPayload
) {
  const supplier = getSupplierByIdService(id);
  const product = store.products.find((p) => p.id === input.productId);
  if (!product) throw new AppError('Product not found.', 404);

  const record = {
    id: generateId('PO'),
    poNumber: generateDocNumber('PO'),
    productId: input.productId,
    quantity: input.quantity,
    unitCost: input.unitCost,
    totalCost: Number((input.quantity * input.unitCost).toFixed(2)),
    date: new Date().toISOString().slice(0, 10),
    status: 'Received' as const,
  };
  supplier.purchaseHistory.unshift(record);
  supplier.updatedAt = new Date().toISOString();
  logActivity(actor.userId, actor.role, 'SUPPLIER_PURCHASE', 'Supplier', id, `Recorded PO ${record.poNumber}`);
  return record;
}
