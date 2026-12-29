import ExcelJS from 'exceljs';
import { store } from '../../mock-data/store';
import { AuthPayload, Product } from '../../types';
import { AppError } from '../../utils/errors';
import { generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';
import { getOrCreateInventoryRecord, recordMovement } from '../inventory/inventory.service';

function linkProductToSupplier(productId: string, supplierId?: string, previousSupplierId?: string) {
  if (previousSupplierId && previousSupplierId !== supplierId) {
    const prev = store.suppliers.find((s) => s.id === previousSupplierId);
    if (prev) {
      prev.productIds = prev.productIds.filter((pid) => pid !== productId);
      prev.updatedAt = new Date().toISOString();
    }
  }
  if (supplierId) {
    const sup = store.suppliers.find((s) => s.id === supplierId);
    if (sup && !sup.productIds.includes(productId)) {
      sup.productIds.push(productId);
      sup.updatedAt = new Date().toISOString();
    }
  }
}

function resolveSupplierIdByIdOrName(supplierId?: string | null, supplierName?: string): string | undefined {
  if (supplierId) {
    const exact = store.suppliers.find((s) => s.id === supplierId);
    if (exact) return exact.id;
  }
  if (supplierName) {
    const q = supplierName.trim().toLowerCase();
    const match = store.suppliers.find((s) => s.id.toLowerCase() === q || s.name.toLowerCase() === q);
    if (match) return match.id;
  }
  return undefined;
}

export function listProductsService(filters: {
  search?: string;
  category?: string;
  status?: string;
}) {
  return store.products.filter((p) => {
    const q = filters.search?.toLowerCase().trim();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q);
    const matchesCategory = !filters.category || p.category.toLowerCase() === filters.category.toLowerCase();
    const matchesStatus = !filters.status || p.status === filters.status;
    return matchesSearch && matchesCategory && matchesStatus;
  });
}

export function getProductByIdService(id: string) {
  const product = store.products.find((p) => p.id === id);
  if (!product) throw new AppError('Product not found.', 404);
  return product;
}

export function createProductService(
  input: Omit<Product, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'supplierId'> & {
    initialStockQty?: number;
    supplierId?: string | null;
  },
  actor: AuthPayload
) {
  const dup = store.products.some((p) => p.sku.toLowerCase() === input.sku.trim().toLowerCase());
  if (dup) throw new AppError(`Product SKU '${input.sku}' already exists.`, 409);

  if (input.supplierId && !store.suppliers.some((s) => s.id === input.supplierId)) {
    throw new AppError(`Supplier '${input.supplierId}' was not found.`, 404);
  }

  const { initialStockQty: rawInitialStockQty, supplierId: rawSupplierId, ...productInput } = input;
  const initialStockQty = Math.max(0, Math.floor(Number(rawInitialStockQty) || 0));
  const reorderLevel = Math.max(0, Math.floor(Number(productInput.reorderLevel ?? 50)));
  const supplierId = rawSupplierId || undefined;
  const openingWarehouse = initialStockQty > 0 || reorderLevel >= 0 ? store.warehouses[0] : undefined;
  if (initialStockQty > 0 && !openingWarehouse) {
    throw new AppError('Create a warehouse before adding opening stock.', 400);
  }
  const now = new Date().toISOString();
  const product: Product = {
    id: generateId('PRD'),
    ...productInput,
    sku: productInput.sku.trim().toUpperCase(),
    unitCost:
      productInput.unitCost !== undefined && Number.isFinite(Number(productInput.unitCost))
        ? Number(productInput.unitCost)
        : undefined,
    reorderLevel,
    supplierId,
    status: 'Active',
    createdAt: now,
    updatedAt: now,
  };
  store.products.unshift(product);

  if (supplierId) {
    linkProductToSupplier(product.id, supplierId);
  }

  if (openingWarehouse) {
    const inventory = getOrCreateInventoryRecord(product.id, openingWarehouse.id);
    inventory.reorderLevel = reorderLevel;
    if (initialStockQty > 0) {
      inventory.onHandQty += initialStockQty;
      recordMovement({
        productId: product.id,
        warehouseId: openingWarehouse.id,
        type: 'GOODS_RECEIPT',
        quantity: initialStockQty,
        referenceId: product.id,
        reason: 'Opening product stock',
        performedBy: actor.userId,
      });
    }
    inventory.updatedAt = now;
  }

  logActivity(actor.userId, actor.role, 'CREATE_PRODUCT', 'Product', product.id, `Created SKU ${product.sku}`);
  return product;
}

export function updateProductService(
  id: string,
  updates: Partial<Omit<Product, 'supplierId'>> & { supplierId?: string | null },
  actor: AuthPayload
) {
  const product = getProductByIdService(id);
  if (updates.sku) {
    const dup = store.products.some(
      (p) => p.id !== id && p.sku.toLowerCase() === updates.sku!.trim().toLowerCase()
    );
    if (dup) throw new AppError('Another product already uses this SKU.', 409);
  }

  const prevSupplierId = product.supplierId;
  if (updates.supplierId !== undefined) {
    if (updates.supplierId && !store.suppliers.some((s) => s.id === updates.supplierId)) {
      throw new AppError(`Supplier '${updates.supplierId}' was not found.`, 404);
    }
    product.supplierId = updates.supplierId || undefined;
    linkProductToSupplier(product.id, product.supplierId, prevSupplierId);
  }

  const { supplierId: _ignored, ...rest } = updates;
  Object.assign(product, rest, {
    ...(rest.sku ? { sku: rest.sku.trim().toUpperCase() } : {}),
    updatedAt: new Date().toISOString(),
  });

  if (rest.reorderLevel !== undefined) {
    const nextReorder = Math.max(0, Math.floor(Number(rest.reorderLevel)));
    product.reorderLevel = nextReorder;
    for (const inv of store.inventory.filter((i) => i.productId === id)) {
      inv.reorderLevel = nextReorder;
      inv.updatedAt = product.updatedAt;
    }
  }

  logActivity(actor.userId, actor.role, 'UPDATE_PRODUCT', 'Product', id, `Updated SKU ${product.sku}`);
  return product;
}

export function deleteProductService(id: string, actor: AuthPayload) {
  const idx = store.products.findIndex((p) => p.id === id);
  if (idx === -1) throw new AppError('Product not found.', 404);
  const [removed] = store.products.splice(idx, 1);
  if (removed.supplierId) {
    linkProductToSupplier(removed.id, undefined, removed.supplierId);
  }
  store.inventory = store.inventory.filter((i) => i.productId !== id);
  logActivity(actor.userId, actor.role, 'DELETE_PRODUCT', 'Product', id, `Deleted SKU ${removed.sku}`);
}

export interface BulkImportRowInput {
  sku: string;
  name: string;
  category: string;
  description?: string;
  unit?: string;
  baseWholesalePrice: number;
  unitCost?: number;
  mrp?: number;
  taxRate?: number;
  reorderLevel?: number;
  supplier?: string;
  supplierId?: string;
  initialStockQty?: number;
}

export function bulkCreateProductsService(rows: BulkImportRowInput[], actor: AuthPayload) {
  const existingSkus = new Set(store.products.map((p) => p.sku.trim().toLowerCase()));
  const openingWarehouse = store.warehouses[0];
  const created: Product[] = [];
  const errors: Array<{ row: number; sku: string; reason: string }> = [];
  const now = new Date().toISOString();

  rows.forEach((row, index) => {
    const rowNum = index + 1;
    const sku = String(row.sku || '').trim().toUpperCase();
    const name = String(row.name || '').trim();
    const category = String(row.category || '').trim();
    const price = Number(row.baseWholesalePrice);

    if (!sku || !name || !category) {
      errors.push({ row: rowNum, sku, reason: 'SKU, name, and category are required.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      errors.push({ row: rowNum, sku, reason: 'Wholesale price must be a positive number.' });
      return;
    }
    if (existingSkus.has(sku.toLowerCase())) {
      errors.push({ row: rowNum, sku, reason: `Duplicate SKU '${sku}'.` });
      return;
    }

    const mrpVal = row.mrp !== undefined && Number(row.mrp) > 0 ? Number(row.mrp) : price;
    const unitCostVal =
      row.unitCost !== undefined && Number.isFinite(Number(row.unitCost)) && Number(row.unitCost) >= 0
        ? Number(row.unitCost)
        : undefined;
    const taxRate = Number.isFinite(Number(row.taxRate)) ? Math.max(0, Math.min(50, Number(row.taxRate))) : 0;
    const reorderLevel = Number.isFinite(Number(row.reorderLevel)) ? Math.max(0, Math.floor(Number(row.reorderLevel))) : 50;
    const initialStockQty = Number.isFinite(Number(row.initialStockQty))
      ? Math.max(0, Math.floor(Number(row.initialStockQty)))
      : 0;
    const supplierId = resolveSupplierIdByIdOrName(row.supplierId, row.supplier);

    const product: Product = {
      id: generateId('PRD'),
      sku,
      name,
      category,
      description: String(row.description || ''),
      unit: String(row.unit || 'Units').trim() || 'Units',
      baseWholesalePrice: price,
      unitCost: unitCostVal,
      mrp: mrpVal,
      taxRate,
      reorderLevel,
      supplierId,
      status: 'Active',
      createdAt: now,
      updatedAt: now,
    };

    store.products.unshift(product);
    existingSkus.add(sku.toLowerCase());
    if (supplierId) {
      linkProductToSupplier(product.id, supplierId);
    }

    if (openingWarehouse) {
      const inv = getOrCreateInventoryRecord(product.id, openingWarehouse.id);
      inv.reorderLevel = reorderLevel;
      if (initialStockQty > 0) {
        inv.onHandQty += initialStockQty;
        recordMovement({
          productId: product.id,
          warehouseId: openingWarehouse.id,
          type: 'GOODS_RECEIPT',
          quantity: initialStockQty,
          referenceId: 'BULK-IMPORT',
          reason: 'Bulk import opening stock',
          performedBy: actor.userId,
        });
      }
      inv.updatedAt = now;
    }

    created.push(product);
  });

  if (created.length > 0) {
    logActivity(
      actor.userId,
      actor.role,
      'BULK_IMPORT_PRODUCTS',
      'Product',
      'BULK',
      `Imported ${created.length} product(s) (${errors.length} skipped)`
    );
  }

  return {
    createdCount: created.length,
    skippedCount: errors.length,
    errors: errors.slice(0, 100),
    products: created,
  };
}

export async function importProductsFromExcelBase64(base64: string, actor: AuthPayload) {
  const clean = base64.includes(',') ? base64.split(',').pop() || '' : base64;
  const buffer = Buffer.from(clean, 'base64');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as any);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new AppError('Excel workbook contains no worksheets.', 400);
  }

  const headers: string[] = [];
  sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  });

  const findVal = (row: ExcelJS.Row, keys: string[]) => {
    for (const key of keys) {
      const idx = headers.findIndex((h) => h === key);
      if (idx > 0) {
        const val = row.getCell(idx).value;
        if (val !== null && val !== undefined) {
          if (typeof val === 'object' && 'text' in val) return String((val as any).text).trim();
          if (typeof val === 'object' && 'result' in val) return String((val as any).result).trim();
          return String(val).trim();
        }
      }
    }
    return '';
  };

  const parsedRows: BulkImportRowInput[] = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const sku = findVal(row, ['sku', 'skucode', 'code']);
    const name = findVal(row, ['name', 'productname', 'product']);
    const category = findVal(row, ['category', 'cat']);
    if (!sku && !name && !category) return;
    const wholesaleStr = findVal(row, ['wholesaleprice', 'basewholesaleprice', 'price', 'rate']);
    const costStr = findVal(row, ['unitcost', 'costprice', 'cost', 'purchaseprice']);
    const mrpStr = findVal(row, ['mrp', 'retailprice']);
    const taxStr = findVal(row, ['taxrate', 'tax', 'gst', 'gstpercent']);
    const reorderStr = findVal(row, ['reorderlevel', 'reorder', 'minstock']);
    const stockStr = findVal(row, ['openingstock', 'initialstockqty', 'initialstock', 'stock', 'stockqty', 'qty']);
    const unit = findVal(row, ['unit', 'uom']) || 'Units';
    const supplier = findVal(row, ['supplier', 'suppliername', 'vendor']);
    const supplierId = findVal(row, ['supplierid']);
    const description = findVal(row, ['description', 'desc']);

    parsedRows.push({
      sku,
      name,
      category,
      description,
      unit,
      baseWholesalePrice: Number(wholesaleStr),
      unitCost: costStr !== '' ? Number(costStr) : undefined,
      mrp: mrpStr !== '' ? Number(mrpStr) : undefined,
      taxRate: taxStr !== '' ? Number(taxStr) : 0,
      reorderLevel: reorderStr !== '' ? Number(reorderStr) : 50,
      initialStockQty: stockStr !== '' ? Number(stockStr) : 0,
      supplier: supplier || undefined,
      supplierId: supplierId || undefined,
    });
  });

  if (parsedRows.length === 0) {
    throw new AppError('No product rows found in the uploaded Excel file.', 400);
  }
  if (parsedRows.length > 2000) {
    throw new AppError('Maximum 2,000 products per import file.', 400);
  }

  return bulkCreateProductsService(parsedRows, actor);
}
