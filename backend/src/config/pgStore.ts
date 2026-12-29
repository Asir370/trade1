import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { InMemoryStore, store } from '../mock-data/store';
import {
  AccountStatus,
  Dealer,
  DispatchStatus,
  GoodsReceipt,
  InvoiceStatus,
  OrderStatus,
  Payment,
  PriceList,
  Product,
  Retailer,
  ReturnItem,
  ReturnStatus,
  SalesOrderItem,
  StockAllocation,
  StockMovement,
  SupplierPurchaseRecord,
  UserRole,
} from '../types';

const toIso = (val: Date | string | null | undefined): string => {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return String(val);
};

interface TableDiff<T extends { id: string }> {
  deletedIds: string[];
  insertedRows: T[];
  updatedRows: T[];
  nextMap: Map<string, string>;
}

interface SnapshotState {
  users: Map<string, string>;
  dealers: Map<string, string>;
  retailers: Map<string, string>;
  products: Map<string, string>;
  suppliers: Map<string, string>;
  priceLists: Map<string, string>;
  dealerProductPrices: Map<string, string>;
  promotions: Map<string, string>;
  warehouses: Map<string, string>;
  inventory: Map<string, string>;
  stockMovements: Map<string, string>;
  goodsReceipts: Map<string, string>;
  stockAllocations: Map<string, string>;
  orders: Map<string, string>;
  dispatches: Map<string, string>;
  invoices: Map<string, string>;
  payments: Map<string, string>;
  returns: Map<string, string>;
  creditNotes: Map<string, string>;
  activityLogs: Map<string, string>;
  tokenBlacklist: Set<string>;
}

function createEmptySnapshot(): SnapshotState {
  return {
    users: new Map(),
    dealers: new Map(),
    retailers: new Map(),
    products: new Map(),
    suppliers: new Map(),
    priceLists: new Map(),
    dealerProductPrices: new Map(),
    promotions: new Map(),
    warehouses: new Map(),
    inventory: new Map(),
    stockMovements: new Map(),
    goodsReceipts: new Map(),
    stockAllocations: new Map(),
    orders: new Map(),
    dispatches: new Map(),
    invoices: new Map(),
    payments: new Map(),
    returns: new Map(),
    creditNotes: new Map(),
    activityLogs: new Map(),
    tokenBlacklist: new Set(),
  };
}

function stableRowKey(value: unknown): string {
  return JSON.stringify(value);
}

function diffById<T extends { id: string }>(prev: Map<string, string>, rows: T[]): TableDiff<T> {
  const nextMap = new Map<string, string>();
  const insertedRows: T[] = [];
  const updatedRows: T[] = [];

  for (const row of rows) {
    const serialized = stableRowKey(row);
    nextMap.set(row.id, serialized);
    const prevVal = prev.get(row.id);
    if (prevVal === undefined) {
      insertedRows.push(row);
    } else if (prevVal !== serialized) {
      updatedRows.push(row);
    }
  }

  const deletedIds: string[] = [];
  for (const prevId of prev.keys()) {
    if (!nextMap.has(prevId)) {
      deletedIds.push(prevId);
    }
  }

  return { deletedIds, insertedRows, updatedRows, nextMap };
}

function diffByKey<T>(
  prev: Map<string, string>,
  rows: T[],
  keyFn: (row: T) => string
): { deletedKeys: string[]; changedRows: T[]; nextMap: Map<string, string> } {
  const nextMap = new Map<string, string>();
  const changedRows: T[] = [];

  for (const row of rows) {
    const key = keyFn(row);
    const serialized = stableRowKey(row);
    nextMap.set(key, serialized);
    if (prev.get(key) !== serialized) {
      changedRows.push(row);
    }
  }

  const deletedKeys: string[] = [];
  for (const prevKey of prev.keys()) {
    if (!nextMap.has(prevKey)) {
      deletedKeys.push(prevKey);
    }
  }

  return { deletedKeys, changedRows, nextMap };
}

function mapStoreRows(data: InMemoryStore) {
  return {
    users: data.users.map((u) => ({
      id: u.id,
      full_name: u.fullName,
      email: u.email,
      phone_number: u.phoneNumber,
      password_hash: u.passwordHash,
      role: u.role,
      status: u.status,
      territory: u.territory ?? null,
      dealer_id: u.dealerId ?? null,
      retailer_id: u.retailerId ?? null,
      created_at: new Date(u.createdAt),
      updated_at: new Date(u.updatedAt),
      last_login: u.lastLogin ? new Date(u.lastLogin) : null,
    })),
    dealers: data.dealers.map((d) => ({
      id: d.id,
      name: d.name,
      contact_person: d.contactPerson,
      email: d.email,
      phone: d.phone,
      address: d.address,
      region: d.region,
      tier: d.tier,
      credit_limit: d.creditLimit,
      outstanding_balance: d.outstandingBalance,
      price_list_id: d.priceListId ?? null,
      assigned_sales_rep_id: d.assignedSalesRepId ?? null,
      status: d.status,
      created_at: new Date(d.createdAt),
      updated_at: new Date(d.updatedAt),
    })),
    retailers: data.retailers.map((r) => ({
      id: r.id,
      store_name: r.storeName,
      owner_name: r.ownerName,
      email: r.email,
      phone: r.phone,
      city: r.city,
      address: r.address,
      linked_dealer_id: r.linkedDealerId ?? null,
      assigned_sales_rep_id: r.assignedSalesRepId ?? null,
      status: r.status,
      created_at: new Date(r.createdAt),
      updated_at: new Date(r.updatedAt),
    })),
    products: data.products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      description: p.description,
      unit: p.unit,
      base_wholesale_price: p.baseWholesalePrice,
      unit_cost: p.unitCost ?? null,
      mrp: p.mrp,
      tax_rate: p.taxRate,
      reorder_level: p.reorderLevel ?? 50,
      supplier_id: p.supplierId ?? null,
      status: p.status,
      created_at: new Date(p.createdAt),
      updated_at: new Date(p.updatedAt),
    })),
    suppliers: data.suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      contact_person: s.contactPerson,
      email: s.email,
      phone: s.phone,
      address: s.address,
      lead_time_days: s.leadTimeDays,
      product_ids: s.productIds as unknown as Prisma.InputJsonValue,
      purchase_history: s.purchaseHistory as unknown as Prisma.InputJsonValue,
      status: s.status,
      created_at: new Date(s.createdAt),
      updated_at: new Date(s.updatedAt),
    })),
    priceLists: data.priceLists.map((pl) => ({
      id: pl.id,
      name: pl.name,
      tier: pl.tier,
      discount_percent: pl.discountPercent,
      effective_from: pl.effectiveFrom,
      status: pl.status,
      created_at: new Date(pl.createdAt),
      updated_at: new Date(pl.updatedAt),
    })),
    dealerProductPrices: data.dealerProductPrices.map((dp) => ({
      dealer_id: dp.dealerId,
      product_id: dp.productId,
      custom_price: dp.customPrice,
    })),
    promotions: data.promotions.map((pr) => ({
      id: pr.id,
      code: pr.code,
      name: pr.name,
      discount_percent: pr.discountPercent,
      min_order_amount: pr.minOrderAmount,
      valid_from: pr.validFrom,
      valid_to: pr.validTo,
      active: pr.active,
    })),
    warehouses: data.warehouses.map((w) => ({
      id: w.id,
      code: w.code,
      name: w.name,
      location: w.location,
      manager_name: w.managerName,
      capacity_units: w.capacityUnits,
      status: w.status,
      created_at: new Date(w.createdAt),
    })),
    inventory: data.inventory.map((i) => ({
      id: i.id,
      product_id: i.productId,
      warehouse_id: i.warehouseId,
      on_hand_qty: i.onHandQty,
      reserved_qty: i.reservedQty,
      reorder_level: i.reorderLevel,
      updated_at: new Date(i.updatedAt),
    })),
    stockMovements: data.stockMovements.map((m) => ({
      id: m.id,
      product_id: m.productId,
      warehouse_id: m.warehouseId,
      type: m.type,
      quantity: m.quantity,
      reference_id: m.referenceId,
      reason: m.reason ?? null,
      performed_by: m.performedBy,
      created_at: new Date(m.createdAt),
    })),
    goodsReceipts: data.goodsReceipts.map((g) => ({
      id: g.id,
      grn_number: g.grnNumber,
      warehouse_id: g.warehouseId,
      supplier_id: g.supplierId ?? null,
      items: g.items as unknown as Prisma.InputJsonValue,
      received_by: g.receivedBy,
      created_at: new Date(g.createdAt),
    })),
    stockAllocations: data.stockAllocations.map((a) => ({
      id: a.id,
      order_id: a.orderId,
      warehouse_id: a.warehouseId,
      picking_status: a.pickingStatus,
      assigned_to: a.assignedTo ?? null,
      updated_at: new Date(a.updatedAt),
    })),
    orders: data.orders.map((o) => ({
      id: o.id,
      order_number: o.orderNumber,
      dealer_id: o.dealerId,
      dealer_name: o.dealerName,
      sales_rep_id: o.salesRepId ?? null,
      warehouse_id: o.warehouseId,
      promo_code: o.promoCode ?? null,
      items: o.items as unknown as Prisma.InputJsonValue,
      subtotal: o.subtotal,
      promo_discount_amount: o.promoDiscountAmount,
      tax_total: o.taxTotal,
      total_amount: o.totalAmount,
      status: o.status,
      stock_reserved: o.stockReserved,
      notes: o.notes ?? null,
      created_by: o.createdBy,
      created_at: new Date(o.createdAt),
      updated_at: new Date(o.updatedAt),
    })),
    dispatches: data.dispatches.map((dp) => ({
      id: dp.id,
      challan_number: dp.challanNumber,
      order_id: dp.orderId,
      order_number: dp.orderNumber,
      dealer_id: dp.dealerId,
      warehouse_id: dp.warehouseId,
      vehicle_number: dp.vehicleNumber,
      driver_name: dp.driverName,
      driver_phone: dp.driverPhone,
      status: dp.status,
      failure_reason: dp.failureReason ?? null,
      dispatched_at: new Date(dp.dispatchedAt),
      delivered_at: dp.deliveredAt ? new Date(dp.deliveredAt) : null,
      updated_at: new Date(dp.updatedAt),
    })),
    invoices: data.invoices.map((inv) => ({
      id: inv.id,
      invoice_number: inv.invoiceNumber,
      order_id: inv.orderId,
      order_number: inv.orderNumber,
      dealer_id: inv.dealerId,
      dealer_name: inv.dealerName,
      subtotal: inv.subtotal,
      tax_amount: inv.taxAmount,
      total_amount: inv.totalAmount,
      paid_amount: inv.paidAmount,
      outstanding_amount: inv.outstandingAmount,
      issue_date: inv.issueDate,
      due_date: inv.dueDate,
      status: inv.status,
      created_at: new Date(inv.createdAt),
      updated_at: new Date(inv.updatedAt),
    })),
    payments: data.payments.map((pay) => ({
      id: pay.id,
      receipt_number: pay.receiptNumber,
      invoice_id: pay.invoiceId,
      invoice_number: pay.invoiceNumber,
      dealer_id: pay.dealerId,
      amount: pay.amount,
      method: pay.method,
      type: pay.type,
      reference: pay.reference ?? null,
      recorded_by: pay.recordedBy,
      created_at: new Date(pay.createdAt),
    })),
    returns: data.returns.map((ret) => ({
      id: ret.id,
      return_number: ret.returnNumber,
      order_id: ret.orderId,
      dealer_id: ret.dealerId,
      warehouse_id: ret.warehouseId,
      items: ret.items as unknown as Prisma.InputJsonValue,
      total_return_amount: ret.totalReturnAmount,
      status: ret.status,
      credit_note_id: ret.creditNoteId ?? null,
      reviewed_by: ret.reviewedBy ?? null,
      created_at: new Date(ret.createdAt),
      updated_at: new Date(ret.updatedAt),
    })),
    creditNotes: data.creditNotes.map((cn) => ({
      id: cn.id,
      credit_note_number: cn.creditNoteNumber,
      return_id: cn.returnId,
      dealer_id: cn.dealerId,
      amount: cn.amount,
      status: cn.status,
      created_at: new Date(cn.createdAt),
    })),
    activityLogs: data.activityLogs.map((log) => ({
      id: log.id,
      actor_id: log.actorId,
      actor_role: log.actorRole,
      action: log.action,
      entity_type: log.entityType,
      entity_id: log.entityId,
      details: log.details,
      created_at: new Date(log.createdAt),
    })),
  };
}

function buildSnapshotFromStore(data: InMemoryStore): SnapshotState {
  const mapped = mapStoreRows(data);
  const toMap = <T extends { id: string }>(rows: T[]) => {
    const m = new Map<string, string>();
    for (const r of rows) m.set(r.id, stableRowKey(r));
    return m;
  };
  const dpMap = new Map<string, string>();
  for (const dp of mapped.dealerProductPrices) {
    dpMap.set(`${dp.dealer_id}::${dp.product_id}`, stableRowKey(dp));
  }
  return {
    users: toMap(mapped.users),
    dealers: toMap(mapped.dealers),
    retailers: toMap(mapped.retailers),
    products: toMap(mapped.products),
    suppliers: toMap(mapped.suppliers),
    priceLists: toMap(mapped.priceLists),
    dealerProductPrices: dpMap,
    promotions: toMap(mapped.promotions),
    warehouses: toMap(mapped.warehouses),
    inventory: toMap(mapped.inventory),
    stockMovements: toMap(mapped.stockMovements),
    goodsReceipts: toMap(mapped.goodsReceipts),
    stockAllocations: toMap(mapped.stockAllocations),
    orders: toMap(mapped.orders),
    dispatches: toMap(mapped.dispatches),
    invoices: toMap(mapped.invoices),
    payments: toMap(mapped.payments),
    returns: toMap(mapped.returns),
    creditNotes: toMap(mapped.creditNotes),
    activityLogs: toMap(mapped.activityLogs),
    tokenBlacklist: new Set(data.tokenBlacklist),
  };
}

async function applyIdDiff<T extends { id: string }>(
  delegate: {
    deleteMany: (args: { where: { id: { in: string[] } } }) => Promise<unknown>;
    createMany: (args: { data: T[]; skipDuplicates?: boolean }) => Promise<unknown>;
    upsert: (args: { where: { id: string }; create: T; update: Omit<T, 'id'> }) => Promise<unknown>;
  },
  diff: TableDiff<T>
): Promise<void> {
  if (diff.deletedIds.length > 0) {
    await delegate.deleteMany({ where: { id: { in: diff.deletedIds } } });
  }
  if (diff.insertedRows.length > 0) {
    const chunkSize = 500;
    for (let i = 0; i < diff.insertedRows.length; i += chunkSize) {
      await delegate.createMany({
        data: diff.insertedRows.slice(i, i + chunkSize),
        skipDuplicates: true,
      });
    }
  }
  for (const row of diff.updatedRows) {
    const { id, ...updateData } = row;
    await delegate.upsert({
      where: { id },
      create: row,
      update: updateData as Omit<T, 'id'>,
    });
  }
}

let lastSnapshot: SnapshotState = createEmptySnapshot();

async function syncRowDiffsWithPrisma(data: InMemoryStore): Promise<void> {
  const mapped = mapStoreRows(data);

  const usersDiff = diffById(lastSnapshot.users, mapped.users);
  const dealersDiff = diffById(lastSnapshot.dealers, mapped.dealers);
  const retailersDiff = diffById(lastSnapshot.retailers, mapped.retailers);
  const productsDiff = diffById(lastSnapshot.products, mapped.products);
  const suppliersDiff = diffById(lastSnapshot.suppliers, mapped.suppliers);
  const priceListsDiff = diffById(lastSnapshot.priceLists, mapped.priceLists);
  const dealerProductPricesDiff = diffByKey(
    lastSnapshot.dealerProductPrices,
    mapped.dealerProductPrices,
    (r) => `${r.dealer_id}::${r.product_id}`
  );
  const promotionsDiff = diffById(lastSnapshot.promotions, mapped.promotions);
  const warehousesDiff = diffById(lastSnapshot.warehouses, mapped.warehouses);
  const inventoryDiff = diffById(lastSnapshot.inventory, mapped.inventory);
  const stockMovementsDiff = diffById(lastSnapshot.stockMovements, mapped.stockMovements);
  const goodsReceiptsDiff = diffById(lastSnapshot.goodsReceipts, mapped.goodsReceipts);
  const stockAllocationsDiff = diffById(lastSnapshot.stockAllocations, mapped.stockAllocations);
  const ordersDiff = diffById(lastSnapshot.orders, mapped.orders);
  const dispatchesDiff = diffById(lastSnapshot.dispatches, mapped.dispatches);
  const invoicesDiff = diffById(lastSnapshot.invoices, mapped.invoices);
  const paymentsDiff = diffById(lastSnapshot.payments, mapped.payments);
  const returnsDiff = diffById(lastSnapshot.returns, mapped.returns);
  const creditNotesDiff = diffById(lastSnapshot.creditNotes, mapped.creditNotes);
  const activityLogsDiff = diffById(lastSnapshot.activityLogs, mapped.activityLogs);

  const addedTokens: string[] = [];
  for (const token of data.tokenBlacklist) {
    if (!lastSnapshot.tokenBlacklist.has(token)) addedTokens.push(token);
  }
  const removedTokens: string[] = [];
  for (const token of lastSnapshot.tokenBlacklist) {
    if (!data.tokenBlacklist.has(token)) removedTokens.push(token);
  }

  const allIdDiffs = [
    usersDiff,
    dealersDiff,
    retailersDiff,
    productsDiff,
    suppliersDiff,
    priceListsDiff,
    promotionsDiff,
    warehousesDiff,
    inventoryDiff,
    stockMovementsDiff,
    goodsReceiptsDiff,
    stockAllocationsDiff,
    ordersDiff,
    dispatchesDiff,
    invoicesDiff,
    paymentsDiff,
    returnsDiff,
    creditNotesDiff,
    activityLogsDiff,
  ];

  const hasChanges =
    allIdDiffs.some((d) => d.deletedIds.length > 0 || d.insertedRows.length > 0 || d.updatedRows.length > 0) ||
    dealerProductPricesDiff.deletedKeys.length > 0 ||
    dealerProductPricesDiff.changedRows.length > 0 ||
    addedTokens.length > 0 ||
    removedTokens.length > 0;

  if (!hasChanges) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    await applyIdDiff(tx.users as never, usersDiff);
    await applyIdDiff(tx.dealers as never, dealersDiff);
    await applyIdDiff(tx.retailers as never, retailersDiff);
    await applyIdDiff(tx.products as never, productsDiff);
    await applyIdDiff(tx.suppliers as never, suppliersDiff);
    await applyIdDiff(tx.price_lists as never, priceListsDiff);
    await applyIdDiff(tx.promotions as never, promotionsDiff);
    await applyIdDiff(tx.warehouses as never, warehousesDiff);
    await applyIdDiff(tx.inventory as never, inventoryDiff);
    await applyIdDiff(tx.stock_movements as never, stockMovementsDiff);
    await applyIdDiff(tx.goods_receipts as never, goodsReceiptsDiff);
    await applyIdDiff(tx.stock_allocations as never, stockAllocationsDiff);
    await applyIdDiff(tx.orders as never, ordersDiff);
    await applyIdDiff(tx.dispatches as never, dispatchesDiff);
    await applyIdDiff(tx.invoices as never, invoicesDiff);
    await applyIdDiff(tx.payments as never, paymentsDiff);
    await applyIdDiff(tx.returns as never, returnsDiff);
    await applyIdDiff(tx.credit_notes as never, creditNotesDiff);
    await applyIdDiff(tx.activity_logs as never, activityLogsDiff);

    for (const key of dealerProductPricesDiff.deletedKeys) {
      const [dealer_id, product_id] = key.split('::');
      await tx.dealer_product_prices.deleteMany({
        where: { dealer_id, product_id },
      });
    }
    for (const row of dealerProductPricesDiff.changedRows) {
      await tx.dealer_product_prices.upsert({
        where: {
          dealer_id_product_id: {
            dealer_id: row.dealer_id,
            product_id: row.product_id,
          },
        },
        create: row,
        update: { custom_price: row.custom_price },
      });
    }

    if (removedTokens.length > 0) {
      await tx.token_blacklist.deleteMany({ where: { token: { in: removedTokens } } });
    }
    if (addedTokens.length > 0) {
      await tx.token_blacklist.createMany({
        data: addedTokens.map((token) => ({ token })),
        skipDuplicates: true,
      });
    }
  }, { maxWait: 10000, timeout: 60000 });

  // Commit snapshot only after the PostgreSQL transaction succeeds
  lastSnapshot = {
    users: usersDiff.nextMap,
    dealers: dealersDiff.nextMap,
    retailers: retailersDiff.nextMap,
    products: productsDiff.nextMap,
    suppliers: suppliersDiff.nextMap,
    priceLists: priceListsDiff.nextMap,
    dealerProductPrices: dealerProductPricesDiff.nextMap,
    promotions: promotionsDiff.nextMap,
    warehouses: warehousesDiff.nextMap,
    inventory: inventoryDiff.nextMap,
    stockMovements: stockMovementsDiff.nextMap,
    goodsReceipts: goodsReceiptsDiff.nextMap,
    stockAllocations: stockAllocationsDiff.nextMap,
    orders: ordersDiff.nextMap,
    dispatches: dispatchesDiff.nextMap,
    invoices: invoicesDiff.nextMap,
    payments: paymentsDiff.nextMap,
    returns: returnsDiff.nextMap,
    creditNotes: creditNotesDiff.nextMap,
    activityLogs: activityLogsDiff.nextMap,
    tokenBlacklist: new Set(data.tokenBlacklist),
  };
}

async function hydrateFromPrisma(): Promise<void> {
  const [
    users,
    dealers,
    retailers,
    products,
    suppliers,
    priceLists,
    dealerProductPrices,
    promotions,
    warehouses,
    inventory,
    stockMovements,
    goodsReceipts,
    stockAllocations,
    orders,
    dispatches,
    invoices,
    payments,
    returns,
    creditNotes,
    activityLogs,
    tokenBlacklist,
  ] = await Promise.all([
    prisma.users.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.dealers.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.retailers.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.products.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.suppliers.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.price_lists.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.dealer_product_prices.findMany(),
    prisma.promotions.findMany(),
    prisma.warehouses.findMany({ orderBy: { created_at: 'asc' } }),
    prisma.inventory.findMany(),
    prisma.stock_movements.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.goods_receipts.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.stock_allocations.findMany({ orderBy: { updated_at: 'desc' } }),
    prisma.orders.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.dispatches.findMany({ orderBy: { dispatched_at: 'desc' } }),
    prisma.invoices.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.payments.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.returns.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.credit_notes.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.activity_logs.findMany({ orderBy: { created_at: 'desc' } }),
    prisma.token_blacklist.findMany(),
  ]);

  store.users = users.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    email: r.email,
    phoneNumber: r.phone_number,
    passwordHash: r.password_hash,
    role: r.role as UserRole,
    status: r.status as AccountStatus,
    territory: r.territory ?? undefined,
    dealerId: r.dealer_id ?? undefined,
    retailerId: r.retailer_id ?? undefined,
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
    lastLogin: r.last_login ? toIso(r.last_login) : undefined,
  }));

  store.dealers = dealers.map((r) => ({
    id: r.id,
    name: r.name,
    contactPerson: r.contact_person,
    email: r.email,
    phone: r.phone,
    address: r.address,
    region: r.region,
    tier: r.tier as Dealer['tier'],
    creditLimit: Number(r.credit_limit),
    outstandingBalance: Number(r.outstanding_balance),
    priceListId: r.price_list_id ?? undefined,
    assignedSalesRepId: r.assigned_sales_rep_id ?? undefined,
    status: r.status as Dealer['status'],
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  }));

  store.retailers = retailers.map((r) => ({
    id: r.id,
    storeName: r.store_name,
    ownerName: r.owner_name,
    email: r.email,
    phone: r.phone,
    city: r.city,
    address: r.address,
    linkedDealerId: r.linked_dealer_id ?? undefined,
    assignedSalesRepId: r.assigned_sales_rep_id ?? undefined,
    status: r.status as Retailer['status'],
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  }));

  store.products = products.map((r) => ({
    id: r.id,
    sku: r.sku,
    name: r.name,
    category: r.category,
    description: r.description,
    unit: r.unit,
    baseWholesalePrice: Number(r.base_wholesale_price),
    unitCost: r.unit_cost !== null && r.unit_cost !== undefined ? Number(r.unit_cost) : undefined,
    mrp: Number(r.mrp),
    taxRate: Number(r.tax_rate),
    reorderLevel: r.reorder_level ?? 50,
    supplierId: r.supplier_id ?? undefined,
    status: r.status as Product['status'],
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  }));

  store.suppliers = suppliers.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    contactPerson: r.contact_person,
    email: r.email,
    phone: r.phone,
    address: r.address,
    leadTimeDays: r.lead_time_days,
    productIds: (r.product_ids as unknown as string[]) || [],
    purchaseHistory: (r.purchase_history as unknown as SupplierPurchaseRecord[]) || [],
    status: r.status as AccountStatus,
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  }));

  store.priceLists = priceLists.map((r) => ({
    id: r.id,
    name: r.name,
    tier: r.tier as PriceList['tier'],
    discountPercent: Number(r.discount_percent),
    effectiveFrom: r.effective_from,
    status: r.status as PriceList['status'],
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  }));

  store.dealerProductPrices = dealerProductPrices.map((r) => ({
    dealerId: r.dealer_id,
    productId: r.product_id,
    customPrice: Number(r.custom_price),
  }));

  store.promotions = promotions.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    discountPercent: Number(r.discount_percent),
    minOrderAmount: Number(r.min_order_amount),
    validFrom: r.valid_from,
    validTo: r.valid_to,
    active: r.active,
  }));

  store.warehouses = warehouses.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    location: r.location,
    managerName: r.manager_name,
    capacityUnits: r.capacity_units,
    status: r.status as AccountStatus,
    createdAt: toIso(r.created_at),
  }));

  store.inventory = inventory.map((r) => ({
    id: r.id,
    productId: r.product_id,
    warehouseId: r.warehouse_id,
    onHandQty: r.on_hand_qty,
    reservedQty: r.reserved_qty,
    reorderLevel: r.reorder_level,
    updatedAt: toIso(r.updated_at),
  }));

  store.stockMovements = stockMovements.map((r) => ({
    id: r.id,
    productId: r.product_id,
    warehouseId: r.warehouse_id,
    type: r.type as StockMovement['type'],
    quantity: r.quantity,
    referenceId: r.reference_id,
    reason: r.reason ?? undefined,
    performedBy: r.performed_by,
    createdAt: toIso(r.created_at),
  }));

  store.goodsReceipts = goodsReceipts.map((r) => ({
    id: r.id,
    grnNumber: r.grn_number,
    warehouseId: r.warehouse_id,
    supplierId: r.supplier_id ?? undefined,
    items: (r.items as unknown as GoodsReceipt['items']) || [],
    receivedBy: r.received_by,
    createdAt: toIso(r.created_at),
  }));

  store.stockAllocations = stockAllocations.map((r) => ({
    id: r.id,
    orderId: r.order_id,
    warehouseId: r.warehouse_id,
    pickingStatus: r.picking_status as StockAllocation['pickingStatus'],
    assignedTo: r.assigned_to ?? undefined,
    updatedAt: toIso(r.updated_at),
  }));

  store.orders = orders.map((r) => ({
    id: r.id,
    orderNumber: r.order_number,
    dealerId: r.dealer_id,
    dealerName: r.dealer_name,
    salesRepId: r.sales_rep_id ?? undefined,
    warehouseId: r.warehouse_id,
    promoCode: r.promo_code ?? undefined,
    items: (r.items as unknown as SalesOrderItem[]) || [],
    subtotal: Number(r.subtotal),
    promoDiscountAmount: Number(r.promo_discount_amount),
    taxTotal: Number(r.tax_total),
    totalAmount: Number(r.total_amount),
    status: r.status as OrderStatus,
    stockReserved: r.stock_reserved,
    notes: r.notes ?? undefined,
    createdBy: r.created_by,
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  }));

  store.dispatches = dispatches.map((r) => ({
    id: r.id,
    challanNumber: r.challan_number,
    orderId: r.order_id,
    orderNumber: r.order_number,
    dealerId: r.dealer_id,
    warehouseId: r.warehouse_id,
    vehicleNumber: r.vehicle_number,
    driverName: r.driver_name,
    driverPhone: r.driver_phone,
    status: r.status as DispatchStatus,
    failureReason: r.failure_reason ?? undefined,
    dispatchedAt: toIso(r.dispatched_at),
    deliveredAt: r.delivered_at ? toIso(r.delivered_at) : undefined,
    updatedAt: toIso(r.updated_at),
  }));

  store.invoices = invoices.map((r) => ({
    id: r.id,
    invoiceNumber: r.invoice_number,
    orderId: r.order_id,
    orderNumber: r.order_number,
    dealerId: r.dealer_id,
    dealerName: r.dealer_name,
    subtotal: Number(r.subtotal),
    taxAmount: Number(r.tax_amount),
    totalAmount: Number(r.total_amount),
    paidAmount: Number(r.paid_amount),
    outstandingAmount: Number(r.outstanding_amount),
    issueDate: r.issue_date,
    dueDate: r.due_date,
    status: r.status as InvoiceStatus,
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  }));

  store.payments = payments.map((r) => ({
    id: r.id,
    receiptNumber: r.receipt_number,
    invoiceId: r.invoice_id,
    invoiceNumber: r.invoice_number,
    dealerId: r.dealer_id,
    amount: Number(r.amount),
    method: r.method as Payment['method'],
    type: r.type as Payment['type'],
    reference: r.reference ?? undefined,
    recordedBy: r.recorded_by,
    createdAt: toIso(r.created_at),
  }));

  store.returns = returns.map((r) => ({
    id: r.id,
    returnNumber: r.return_number,
    orderId: r.order_id,
    dealerId: r.dealer_id,
    warehouseId: r.warehouse_id,
    items: (r.items as unknown as ReturnItem[]) || [],
    totalReturnAmount: Number(r.total_return_amount),
    status: r.status as ReturnStatus,
    creditNoteId: r.credit_note_id ?? undefined,
    reviewedBy: r.reviewed_by ?? undefined,
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  }));

  store.creditNotes = creditNotes.map((r) => ({
    id: r.id,
    creditNoteNumber: r.credit_note_number,
    returnId: r.return_id,
    dealerId: r.dealer_id,
    amount: Number(r.amount),
    status: r.status as 'ISSUED' | 'REFUNDED',
    createdAt: toIso(r.created_at),
  }));

  store.activityLogs = activityLogs.map((r) => ({
    id: r.id,
    actorId: r.actor_id,
    actorRole: r.actor_role as UserRole | 'SYSTEM',
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    details: r.details,
    createdAt: toIso(r.created_at),
  }));

  store.tokenBlacklist = new Set<string>(tokenBlacklist.map((r) => r.token));

  // Snapshot hydrated state so writes only sync changed/new/deleted rows
  lastSnapshot = buildSnapshotFromStore(store);
}

let pgEnabled = false;
let writeQueue: Promise<void> = Promise.resolve();

export function isPostgresEnabled(): boolean {
  return pgEnabled;
}

export async function initPostgresStore(): Promise<void> {
  if (process.env.NODE_ENV === 'test') return;

  await prisma.$connect();
  pgEnabled = true;

  const userCount = await prisma.users.count();
  if (userCount === 0) {
    // A newly connected database is authoritative. Do not copy the previous
    // local/in-memory snapshot into it and do not create demo credentials.
    // Hydration clears the process store from the database's empty tables.
    await hydrateFromPrisma();
    console.log(
      'Connected to an empty PostgreSQL database; no users or demo data were created.'
    );
  } else {
    await hydrateFromPrisma();
    console.log(
      `Hydrated store from local PostgreSQL via Prisma (${store.users.length} user(s), ${store.dealers.length} dealer(s), ${store.products.length} product(s), ${store.orders.length} order(s)).`
    );
  }
}

export function persistStoreToPostgres(): Promise<void> {
  if (!pgEnabled || process.env.NODE_ENV === 'test') return Promise.resolve();

  writeQueue = writeQueue
    .then(async () => {
      await syncRowDiffsWithPrisma(store);
    })
    .catch((err) => {
      console.error('Failed to persist row-level diffs via Prisma:', err);
    });

  return writeQueue;
}
