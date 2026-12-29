import { store } from '../../mock-data/store';
import { AuthPayload, OrderStatus, SalesOrder, SalesOrderItem } from '../../types';
import { AppError } from '../../utils/errors';
import { generateDocNumber, generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';
import { resolveDealerUnitPrice } from '../pricing/pricing.service';
import { getBestQuantityOfferForLine } from '../operations/operations.cache';
import {
  getAvailableQty,
  getOrCreateInventoryRecord,
  releaseReservedStock,
  reserveStock,
} from '../inventory/inventory.service';

export function listOrdersService(actor: AuthPayload) {
  if (actor.role === 'DEALER') {
    return store.orders.filter((o) => o.dealerId === actor.dealerId);
  }
  if (actor.role === 'SALES') {
    const assignedDealerIds = new Set(
      store.dealers.filter((d) => d.assignedSalesRepId === actor.userId).map((d) => d.id)
    );
    return store.orders.filter((o) => assignedDealerIds.has(o.dealerId));
  }
  return store.orders;
}

export function getOrderByIdService(id: string, actor: AuthPayload) {
  const order = store.orders.find((o) => o.id === id);
  if (!order) throw new AppError('Sales order not found.', 404);

  if (actor.role === 'DEALER' && order.dealerId !== actor.dealerId) {
    throw new AppError('Forbidden: you can only view your own orders.', 403);
  }
  if (actor.role === 'SALES') {
    const dealer = store.dealers.find((d) => d.id === order.dealerId);
    if (!dealer || dealer.assignedSalesRepId !== actor.userId) {
      throw new AppError('Forbidden: order belongs to a dealer outside your territory.', 403);
    }
  }
  return order;
}

export function createOrderService(
  input: {
    dealerId?: string;
    warehouseId: string;
    promoCode?: string;
    notes?: string;
    items: { productId: string; quantity: number }[];
  },
  actor: AuthPayload
) {
  const targetDealerId = actor.role === 'DEALER' ? actor.dealerId : input.dealerId;
  if (!targetDealerId) {
    throw new AppError('dealerId is required.', 400);
  }

  const dealer = store.dealers.find((d) => d.id === targetDealerId);
  if (!dealer) throw new AppError('Dealer not found.', 404);
  if (dealer.status !== 'Active') {
    throw new AppError(`Dealer '${dealer.name}' is currently ${dealer.status} and cannot place orders.`, 400);
  }

  if (actor.role === 'SALES' && dealer.assignedSalesRepId !== actor.userId) {
    throw new AppError('Forbidden: you can only create orders for your assigned dealers.', 403);
  }

  const warehouse = store.warehouses.find((w) => w.id === input.warehouseId);
  if (!warehouse) throw new AppError('Warehouse not found.', 404);

  // 0. Block new orders when the dealer has overdue unpaid invoices
  const today = new Date().toISOString().slice(0, 10);
  const overdueInvoices = store.invoices.filter(
    (inv) =>
      inv.dealerId === dealer.id &&
      inv.outstandingAmount > 0 &&
      (inv.status === 'OVERDUE' || inv.dueDate < today)
  );
  if (overdueInvoices.length > 0) {
    const overdueTotal = Number(
      overdueInvoices.reduce((sum, inv) => sum + inv.outstandingAmount, 0).toFixed(2)
    );
    throw new AppError(
      `Order blocked: dealer '${dealer.name}' has ${overdueInvoices.length} overdue invoice(s) totaling ${overdueTotal}. Clear overdue dues before placing a new order.`,
      400
    );
  }

  // 1. Validate stock availability (aggregating duplicate product lines) and compute authoritative dealer pricing
  const requestedQtyByProduct = new Map<string, number>();
  for (const item of input.items) {
    requestedQtyByProduct.set(
      item.productId,
      (requestedQtyByProduct.get(item.productId) || 0) + item.quantity
    );
  }
  for (const [productId, totalQty] of requestedQtyByProduct.entries()) {
    const product = store.products.find((p) => p.id === productId && p.status === 'Active');
    if (!product) {
      throw new AppError(`Active product '${productId}' not found.`, 404);
    }
    const invRec = getOrCreateInventoryRecord(product.id, input.warehouseId);
    const available = getAvailableQty(invRec);
    if (available < totalQty) {
      throw new AppError(
        `Insufficient available stock for '${product.name}'. Available: ${available}, Requested: ${totalQty}`,
        400
      );
    }
  }

  const computedItems: SalesOrderItem[] = [];
  let subtotal = 0;

  for (const item of input.items) {
    const product = store.products.find((p) => p.id === item.productId && p.status === 'Active');
    if (!product) {
      throw new AppError(`Active product '${item.productId}' not found.`, 404);
    }

    const pricing = resolveDealerUnitPrice(dealer.id, product.id);
    const qtyOffer = getBestQuantityOfferForLine(product.id, item.quantity);
    let appliedUnitPrice = pricing.appliedUnitPrice;
    let discountPercent = pricing.discountPercent;
    let freeQty: number | undefined;
    let offerCode: string | undefined;

    if (qtyOffer) {
      if (qtyOffer.discountPercent > 0) {
        appliedUnitPrice = Number(
          (appliedUnitPrice * (1 - qtyOffer.discountPercent / 100)).toFixed(2)
        );
        discountPercent = Number(
          (((pricing.basePrice - appliedUnitPrice) / pricing.basePrice) * 100).toFixed(2)
        );
      }
      if (qtyOffer.offerQuantity > 0) {
        freeQty = Math.floor(item.quantity / qtyOffer.minQuantity) * qtyOffer.offerQuantity;
      }
      offerCode = qtyOffer.code;
    }

    const lineSubtotal = Number((appliedUnitPrice * item.quantity).toFixed(2));
    subtotal = Number((subtotal + lineSubtotal).toFixed(2));

    computedItems.push({
      productId: product.id,
      sku: product.sku,
      productName: product.name,
      quantity: item.quantity,
      basePrice: pricing.basePrice,
      appliedUnitPrice,
      discountPercent: Math.max(0, discountPercent),
      taxRate: product.taxRate,
      lineSubtotal,
      lineTax: 0,
      lineTotal: lineSubtotal,
      ...(freeQty ? { freeQty } : {}),
      ...(offerCode ? { offerCode } : {}),
    });
  }

  // 2. Apply promotion code if provided
  let promoDiscountAmount = 0;
  let appliedPromoCode: string | undefined;
  if (input.promoCode) {
    const promo = store.promotions.find(
      (p) => p.code.toUpperCase() === input.promoCode!.trim().toUpperCase() && p.active
    );
    if (!promo) {
      throw new AppError(`Invalid or inactive promotion code '${input.promoCode}'.`, 400);
    }
    const today = new Date().toISOString().slice(0, 10);
    if (promo.validFrom && today < promo.validFrom) {
      throw new AppError(`Promotion '${promo.code}' is not active until ${promo.validFrom}.`, 400);
    }
    if (promo.validTo && today > promo.validTo) {
      throw new AppError(`Promotion '${promo.code}' expired on ${promo.validTo}.`, 400);
    }
    if (subtotal < promo.minOrderAmount) {
      throw new AppError(
        `Order subtotal (${subtotal}) must be at least ${promo.minOrderAmount} for promo '${promo.code}'.`,
        400
      );
    }
    promoDiscountAmount = Number(((subtotal * promo.discountPercent) / 100).toFixed(2));
    appliedPromoCode = promo.code;
  }

  // 3. Calculate taxes proportionally after promo discount
  const discountRatio = subtotal > 0 ? (subtotal - promoDiscountAmount) / subtotal : 1;
  let taxTotal = 0;
  for (const ci of computedItems) {
    const taxableLine = ci.lineSubtotal * discountRatio;
    ci.lineTax = Number(((taxableLine * ci.taxRate) / 100).toFixed(2));
    ci.lineTotal = Number((taxableLine + ci.lineTax).toFixed(2));
    taxTotal = Number((taxTotal + ci.lineTax).toFixed(2));
  }

  const totalAmount = Number((subtotal - promoDiscountAmount + taxTotal).toFixed(2));

  // 4. Enforce dealer credit limit including uninvoiced open orders
  const invoicedOrderIds = new Set(store.invoices.map((i) => i.orderId));
  const openUninvoicedTotal = store.orders
    .filter(
      (o) =>
        o.dealerId === dealer.id &&
        o.status !== 'CANCELLED' &&
        o.status !== 'REJECTED' &&
        !invoicedOrderIds.has(o.id)
    )
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const projectedExposure = Number((dealer.outstandingBalance + openUninvoicedTotal + totalAmount).toFixed(2));
  if (projectedExposure > dealer.creditLimit) {
    throw new AppError(
      `Credit limit exceeded. Outstanding: ${dealer.outstandingBalance}, Open Orders: ${Number(openUninvoicedTotal.toFixed(2))}, New Order: ${totalAmount}, Credit Limit: ${dealer.creditLimit}`,
      400
    );
  }

  // 5. Create order and reserve stock (onHandQty is untouched until dispatch)
  const now = new Date().toISOString();
  const orderId = generateId('ORD');
  const order: SalesOrder = {
    id: orderId,
    orderNumber: generateDocNumber('SO'),
    dealerId: dealer.id,
    dealerName: dealer.name,
    salesRepId: dealer.assignedSalesRepId,
    warehouseId: input.warehouseId,
    promoCode: appliedPromoCode,
    items: computedItems,
    subtotal,
    promoDiscountAmount,
    taxTotal,
    totalAmount,
    status: 'PENDING',
    stockReserved: true,
    notes: input.notes,
    createdBy: actor.userId,
    createdAt: now,
    updatedAt: now,
  };

  for (const ci of computedItems) {
    reserveStock(ci.productId, input.warehouseId, ci.quantity, orderId, actor.userId);
  }

  store.orders.unshift(order);
  logActivity(
    actor.userId,
    actor.role,
    'CREATE_ORDER',
    'SalesOrder',
    order.id,
    `Created ${order.orderNumber} for ${dealer.name} (Total: ${order.totalAmount})`
  );
  return order;
}

export function updateOrderStatusService(id: string, nextStatus: OrderStatus, actor: AuthPayload) {
  const order = getOrderByIdService(id, actor);

  if (order.status === 'DISPATCHED' || order.status === 'DELIVERED') {
    throw new AppError(`Cannot change status of an order that is already ${order.status}.`, 400);
  }

  if (order.status === 'CANCELLED' || order.status === 'REJECTED') {
    throw new AppError(`Cannot re-open an order that is already ${order.status}.`, 400);
  }

  if (nextStatus === 'DISPATCHED' || nextStatus === 'DELIVERED') {
    throw new AppError(
      `Use the Dispatch workflow to mark order as ${nextStatus} so stock is properly deducted.`,
      400
    );
  }

  if (actor.role === 'DEALER' && (nextStatus !== 'CANCELLED' || order.status !== 'PENDING')) {
    throw new AppError('Dealers can only cancel their own PENDING orders.', 403);
  }

  if ((nextStatus === 'REJECTED' || nextStatus === 'CANCELLED') && order.stockReserved) {
    for (const item of order.items) {
      releaseReservedStock(item.productId, order.warehouseId, item.quantity, order.id, actor.userId);
    }
    order.stockReserved = false;
  }

  order.status = nextStatus;
  order.updatedAt = new Date().toISOString();
  logActivity(actor.userId, actor.role, 'UPDATE_ORDER_STATUS', 'SalesOrder', order.id, `Status → ${nextStatus}`);
  return order;
}
