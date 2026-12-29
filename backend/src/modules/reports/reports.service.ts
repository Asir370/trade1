import { store } from '../../mock-data/store';
import { AuthPayload } from '../../types';
import { getAvailableQty } from '../inventory/inventory.service';
import {
  getLatestPurchaseOrderUnitCost,
  getSalespersonCommissionRate,
} from '../operations/operations.cache';

function getEffectiveUnitCost(
  productId: string,
  fallbackPrice: number
): { unitCost: number; costSource: 'SUPPLIER_PO' | 'PURCHASE_ORDER' | 'PRODUCT_COST' | 'WHOLESALE_FALLBACK' } {
  // 1. Latest supplier purchase history cost
  let latestSupplierCost: { date: string; unitCost: number } | null = null;
  for (const supplier of store.suppliers) {
    for (const po of supplier.purchaseHistory || []) {
      if (po.productId === productId && Number(po.unitCost) > 0) {
        if (!latestSupplierCost || po.date >= latestSupplierCost.date) {
          latestSupplierCost = { date: po.date, unitCost: Number(po.unitCost) };
        }
      }
    }
  }
  if (latestSupplierCost) {
    return { unitCost: latestSupplierCost.unitCost, costSource: 'SUPPLIER_PO' };
  }

  // 2. Latest completed Core Operations PURCHASE_ORDER unit cost
  const opCost = getLatestPurchaseOrderUnitCost(productId);
  if (opCost && opCost > 0) {
    return { unitCost: opCost, costSource: 'PURCHASE_ORDER' };
  }

  // 3. Explicit unitCost stored on the Product master record
  const product = store.products.find((p) => p.id === productId);
  if (product?.unitCost !== undefined && product.unitCost > 0) {
    return { unitCost: Number(product.unitCost), costSource: 'PRODUCT_COST' };
  }

  // 4. Fallback to product base wholesale price
  return { unitCost: fallbackPrice, costSource: 'WHOLESALE_FALLBACK' };
}

export function salesReportService() {
  const validOrders = store.orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED');
  const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  return {
    totalOrders: validOrders.length,
    totalRevenue: Number(totalRevenue.toFixed(2)),
    averageOrderValue: validOrders.length ? Number((totalRevenue / validOrders.length).toFixed(2)) : 0,
    byStatus: store.orders.reduce<Record<string, number>>((acc, o) => {
      acc[o.status] = (acc[o.status] || 0) + 1;
      return acc;
    }, {}),
  };
}

export function inventoryReportService() {
  const items = store.inventory.map((rec) => {
    const prod = store.products.find((p) => p.id === rec.productId);
    const available = getAvailableQty(rec);
    return {
      productId: rec.productId,
      sku: prod?.sku,
      name: prod?.name,
      warehouseId: rec.warehouseId,
      onHandQty: rec.onHandQty,
      reservedQty: rec.reservedQty,
      availableQty: available,
      lowStock: available <= rec.reorderLevel,
    };
  });
  return {
    totalOnHand: items.reduce((s, i) => s + i.onHandQty, 0),
    totalReserved: items.reduce((s, i) => s + i.reservedQty, 0),
    lowStockCount: items.filter((i) => i.lowStock).length,
    items,
  };
}

export function dealerReportService() {
  return store.dealers.map((d) => {
    const orders = store.orders.filter(
      (o) => o.dealerId === d.id && o.status !== 'CANCELLED' && o.status !== 'REJECTED'
    );
    return {
      dealerId: d.id,
      name: d.name,
      tier: d.tier,
      ordersCount: orders.length,
      totalOrderedValue: Number(orders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2)),
      creditLimit: d.creditLimit,
      outstandingBalance: d.outstandingBalance,
    };
  });
}

export function outstandingReportService() {
  const unpaid = store.invoices.filter((i) => i.outstandingAmount > 0);
  return {
    totalOutstanding: Number(unpaid.reduce((s, i) => s + i.outstandingAmount, 0).toFixed(2)),
    invoiceCount: unpaid.length,
    invoices: unpaid,
  };
}

export function collectionsReportService() {
  const collections = store.payments.filter((p) => p.type === 'PAYMENT');
  const refunds = store.payments.filter((p) => p.type === 'REFUND');
  const totalCollected = collections.reduce((s, p) => s + p.amount, 0);
  const totalRefunded = refunds.reduce((s, p) => s + p.amount, 0);
  return {
    totalCollected: Number(totalCollected.toFixed(2)),
    totalRefunded: Number(totalRefunded.toFixed(2)),
    netCollections: Number((totalCollected - totalRefunded).toFixed(2)),
    receiptsCount: collections.length,
    payments: store.payments,
  };
}

export function productPerformanceService() {
  const map = new Map<string, { productId: string; sku: string; name: string; unitsSold: number; revenue: number }>();
  for (const order of store.orders) {
    if (order.status === 'CANCELLED' || order.status === 'REJECTED') continue;
    for (const item of order.items) {
      const curr = map.get(item.productId) || {
        productId: item.productId,
        sku: item.sku,
        name: item.productName,
        unitsSold: 0,
        revenue: 0,
      };
      curr.unitsSold += item.quantity;
      curr.revenue = Number((curr.revenue + item.lineTotal).toFixed(2));
      map.set(item.productId, curr);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
}

export function salesRepPerformanceService() {
  const reps = store.users.filter((u) => u.role === 'SALES');
  return reps.map((rep) => {
    const assignedDealers = store.dealers.filter((d) => d.assignedSalesRepId === rep.id);
    const dealerIds = new Set(assignedDealers.map((d) => d.id));
    const repOrders = store.orders.filter(
      (o) => dealerIds.has(o.dealerId) && o.status !== 'CANCELLED' && o.status !== 'REJECTED'
    );
    return {
      salesRepId: rep.id,
      fullName: rep.fullName,
      territory: rep.territory,
      assignedDealersCount: assignedDealers.length,
      ordersCount: repOrders.length,
      totalSales: Number(repOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2)),
    };
  });
}

export function activityLogsService(actor: AuthPayload) {
  const visibleLogs = store.activityLogs.filter((log) => log.action !== 'LOGIN' && log.action !== 'LOGOUT');
  if (actor.role === 'ADMIN') return visibleLogs;

  const relevantEntityIds = new Set<string>();
  const relevantEntityTypes = new Set<string>();

  if (actor.role === 'SALES') {
    const assignedDealers = store.dealers.filter((item) => item.assignedSalesRepId === actor.userId);
    const dealerIds = new Set(assignedDealers.map((d) => d.id));
    for (const dealer of assignedDealers) relevantEntityIds.add(dealer.id);
    for (const order of store.orders.filter((item) => dealerIds.has(item.dealerId))) relevantEntityIds.add(order.id);
    for (const ret of store.retailers.filter((item) => item.assignedSalesRepId === actor.userId || (item.linkedDealerId && dealerIds.has(item.linkedDealerId)))) {
      relevantEntityIds.add(ret.id);
    }
    return visibleLogs.filter(
      (log) =>
        log.actorId === actor.userId ||
        relevantEntityIds.has(log.entityId) ||
        (['SALES_TARGET', 'SALES_COMMISSION', 'SALES_TERRITORY', 'DELIVERY_ROUTE'].some((k) => log.action.includes(k)))
    );
  }
  if (actor.role === 'INVENTORY') {
    const inventoryTypes = new Set(['Warehouse', 'Dispatch', 'Return', 'Inventory', 'Product', 'SalesOrder', 'Supplier', 'CoreOperation']);
    return visibleLogs.filter((log) => log.actorId === actor.userId || inventoryTypes.has(log.entityType));
  }
  if (actor.role === 'FINANCE') {
    const financeTypes = new Set(['Invoice', 'Payment', 'Return', 'CreditNote', 'Pricing', 'PriceList', 'CoreOperation']);
    return visibleLogs.filter((log) => log.actorId === actor.userId || financeTypes.has(log.entityType));
  }
  if (actor.role === 'DEALER' && actor.dealerId) {
    for (const order of store.orders.filter((item) => item.dealerId === actor.dealerId)) relevantEntityIds.add(order.id);
    for (const dispatch of store.dispatches.filter((item) => item.dealerId === actor.dealerId)) relevantEntityIds.add(dispatch.id);
    for (const invoice of store.invoices.filter((item) => item.dealerId === actor.dealerId)) relevantEntityIds.add(invoice.id);
    for (const payment of store.payments.filter((item) => item.dealerId === actor.dealerId)) relevantEntityIds.add(payment.id);
    for (const ret of store.returns.filter((item) => item.dealerId === actor.dealerId)) relevantEntityIds.add(ret.id);
    relevantEntityTypes.add('SalesOrder');
    relevantEntityTypes.add('Dispatch');
    relevantEntityTypes.add('Invoice');
    relevantEntityTypes.add('Payment');
    relevantEntityTypes.add('Return');
    return visibleLogs.filter(
      (log) => log.actorId === actor.userId || (relevantEntityTypes.has(log.entityType) && relevantEntityIds.has(log.entityId))
    );
  }

  return visibleLogs.filter((log) => log.actorId === actor.userId);
}

export function dealerProfitabilityReportService() {
  const rows = new Map<
    string,
    {
      dealerId: string;
      dealerName: string;
      orders: number;
      revenue: number;
      estimatedCost: number;
      grossProfit: number;
      marginPercent: number;
      costSource: 'SUPPLIER_PO' | 'PURCHASE_ORDER' | 'PRODUCT_COST' | 'WHOLESALE_FALLBACK';
    }
  >();
  for (const order of store.orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED')) {
    const dealer = store.dealers.find((d) => d.id === order.dealerId);
    const current = rows.get(order.dealerId) || {
      dealerId: order.dealerId,
      dealerName: dealer?.name || order.dealerName,
      orders: 0,
      revenue: 0,
      estimatedCost: 0,
      grossProfit: 0,
      marginPercent: 0,
      costSource: 'WHOLESALE_FALLBACK' as const,
    };
    current.orders += 1;
    const netOrderRevenue = Number((order.subtotal - order.promoDiscountAmount).toFixed(2));
    let orderCost = 0;
    for (const item of order.items) {
      const product = store.products.find((p) => p.id === item.productId);
      const { unitCost, costSource } = getEffectiveUnitCost(
        item.productId,
        product?.baseWholesalePrice ?? item.basePrice
      );
      if (costSource !== 'WHOLESALE_FALLBACK') current.costSource = costSource;
      orderCost += unitCost * (item.quantity + (item.freeQty || 0));
    }
    current.revenue = Number((current.revenue + netOrderRevenue).toFixed(2));
    current.estimatedCost = Number((current.estimatedCost + orderCost).toFixed(2));
    current.grossProfit = Number((current.revenue - current.estimatedCost).toFixed(2));
    current.marginPercent = current.revenue ? Number(((current.grossProfit / current.revenue) * 100).toFixed(2)) : 0;
    rows.set(order.dealerId, current);
  }
  return Array.from(rows.values()).sort((a, b) => b.grossProfit - a.grossProfit);
}

export function salespersonProfitabilityReportService() {
  const rows = new Map<
    string,
    {
      salesRepId: string;
      salesRepName: string;
      orders: number;
      revenue: number;
      commissionRate: number;
      commission: number;
      netContribution: number;
    }
  >();
  for (const order of store.orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED')) {
    const repId = order.salesRepId || 'UNASSIGNED';
    const rep = store.users.find((u) => u.id === repId);
    const rate = repId === 'UNASSIGNED' ? 0 : getSalespersonCommissionRate(repId, 0.02);
    const current = rows.get(repId) || {
      salesRepId: repId,
      salesRepName: rep?.fullName || 'Unassigned',
      orders: 0,
      revenue: 0,
      commissionRate: rate,
      commission: 0,
      netContribution: 0,
    };
    current.orders += 1;
    current.revenue = Number((current.revenue + order.totalAmount).toFixed(2));
    current.commission = Number((current.revenue * rate).toFixed(2));
    current.netContribution = Number((current.revenue - current.commission).toFixed(2));
    rows.set(repId, current);
  }
  return Array.from(rows.values()).sort((a, b) => b.netContribution - a.netContribution);
}

export function commissionReportService() {
  const validOrders = store.orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED');
  const byRep = new Map<
    string,
    {
      salesRepId: string;
      salesRepName: string;
      territory?: string;
      orders: number;
      sales: number;
      commissionRate: number;
      commission: number;
    }
  >();
  for (const order of validOrders) {
    const repId = order.salesRepId || 'UNASSIGNED';
    const rep = store.users.find((u) => u.id === repId);
    const rate = repId === 'UNASSIGNED' ? 0 : getSalespersonCommissionRate(repId, 0.02);
    const current = byRep.get(repId) || {
      salesRepId: repId,
      salesRepName: rep?.fullName || 'Unassigned',
      territory: rep?.territory,
      orders: 0,
      sales: 0,
      commissionRate: rate,
      commission: 0,
    };
    current.orders += 1;
    current.sales = Number((current.sales + order.totalAmount).toFixed(2));
    current.commission = Number((current.sales * rate).toFixed(2));
    byRep.set(repId, current);
  }
  return Array.from(byRep.values());
}

export function profitabilityReportService() {
  const rows = new Map<
    string,
    {
      productId: string;
      sku: string;
      product: string;
      unitsSold: number;
      revenue: number;
      unitCost: number;
      estimatedCost: number;
      grossProfit: number;
      marginPercent: number;
      costSource: 'SUPPLIER_PO' | 'PURCHASE_ORDER' | 'PRODUCT_COST' | 'WHOLESALE_FALLBACK';
    }
  >();
  for (const order of store.orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED')) {
    for (const item of order.items) {
      const product = store.products.find((p) => p.id === item.productId);
      const { unitCost, costSource } = getEffectiveUnitCost(
        item.productId,
        product?.baseWholesalePrice ?? item.basePrice
      );
      const current = rows.get(item.productId) || {
        productId: item.productId,
        sku: item.sku,
        product: item.productName,
        unitsSold: 0,
        revenue: 0,
        unitCost,
        estimatedCost: 0,
        grossProfit: 0,
        marginPercent: 0,
        costSource,
      };
      const revenue = item.lineSubtotal;
      const estimatedCost = unitCost * (item.quantity + (item.freeQty || 0));
      current.unitsSold += item.quantity;
      current.revenue = Number((current.revenue + revenue).toFixed(2));
      current.unitCost = unitCost;
      current.costSource = costSource;
      current.estimatedCost = Number((current.estimatedCost + estimatedCost).toFixed(2));
      current.grossProfit = Number((current.revenue - current.estimatedCost).toFixed(2));
      current.marginPercent = current.revenue ? Number(((current.grossProfit / current.revenue) * 100).toFixed(2)) : 0;
      rows.set(item.productId, current);
    }
  }
  return Array.from(rows.values()).sort((a, b) => b.grossProfit - a.grossProfit);
}
