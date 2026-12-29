import { prisma } from '../../config/prisma';

export interface QuantityOfferRule {
  id: string;
  code: string;
  name: string;
  productId: string;
  minQuantity: number;
  offerQuantity: number;
  discountPercent: number;
  validFrom?: string;
  validTo?: string;
  status: string;
}

export interface CommissionRule {
  id: string;
  ownerId: string;
  commissionRatePercent: number; // e.g. 5 means 5%
  status: string;
  updatedAt: string;
}

export interface PurchaseOrderCostRule {
  id: string;
  productId: string;
  unitCost: number;
  completedAt: string;
}

const quantityOffers: QuantityOfferRule[] = [];
const commissionRules = new Map<string, CommissionRule>();
const purchaseOrderCosts: PurchaseOrderCostRule[] = [];

function toQuantityOffer(row: {
  id: string;
  status: string;
  payload: unknown;
}): QuantityOfferRule | null {
  const p = (row.payload || {}) as Record<string, unknown>;
  const productId = typeof p.productId === 'string' ? p.productId : '';
  const minQuantity = Number(p.minQuantity || 0);
  const offerQuantity = Number(p.offerQuantity || 0);
  const discountPercent = Number(p.discountPercent || 0);
  if (!productId || minQuantity <= 0) return null;
  return {
    id: row.id,
    code: typeof p.code === 'string' && p.code.trim() ? p.code.trim().toUpperCase() : row.id,
    name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : 'Quantity Offer',
    productId,
    minQuantity,
    offerQuantity: Math.max(0, offerQuantity),
    discountPercent: Math.max(0, Math.min(80, discountPercent)),
    validFrom: typeof p.validFrom === 'string' ? p.validFrom : undefined,
    validTo: typeof p.validTo === 'string' ? p.validTo : undefined,
    status: row.status,
  };
}

function toCommissionRule(row: {
  id: string;
  owner_id: string | null;
  status: string;
  payload: unknown;
  updated_at: Date | string;
}): CommissionRule | null {
  const p = (row.payload || {}) as Record<string, unknown>;
  const ownerId =
    typeof p.ownerId === 'string' && p.ownerId.trim()
      ? p.ownerId.trim()
      : row.owner_id || '';
  const rate = Number(p.commissionRate);
  if (!ownerId || !Number.isFinite(rate) || rate < 0 || rate > 100) return null;
  return {
    id: row.id,
    ownerId,
    commissionRatePercent: rate,
    status: row.status,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export function resetOperationsCache(): void {
  quantityOffers.length = 0;
  commissionRules.clear();
  purchaseOrderCosts.length = 0;
}

export function syncOperationIntoCache(row: {
  id: string;
  operation_type: string;
  owner_id: string | null;
  status: string;
  payload: unknown;
  updated_at: Date | string;
}): void {
  if (row.operation_type === 'QUANTITY_OFFER') {
    const idx = quantityOffers.findIndex((o) => o.id === row.id);
    if (idx >= 0) quantityOffers.splice(idx, 1);
    const rule = toQuantityOffer(row);
    if (rule && rule.status !== 'INACTIVE' && rule.status !== 'CANCELLED') {
      quantityOffers.unshift(rule);
    }
  }

  if (row.operation_type === 'SALES_COMMISSION') {
    const rule = toCommissionRule(row);
    if (!rule) return;
    if (rule.status === 'INACTIVE' || rule.status === 'CANCELLED') {
      const existing = commissionRules.get(rule.ownerId);
      if (existing?.id === rule.id) commissionRules.delete(rule.ownerId);
    } else {
      commissionRules.set(rule.ownerId, rule);
    }
  }

  if (row.operation_type === 'PURCHASE_ORDER' && row.status === 'COMPLETED') {
    const p = (row.payload || {}) as Record<string, unknown>;
    const productId = typeof p.productId === 'string' ? p.productId : '';
    const unitCost = Number(p.unitCost || 0);
    if (productId && Number.isFinite(unitCost) && unitCost > 0) {
      const idx = purchaseOrderCosts.findIndex((c) => c.id === row.id);
      if (idx >= 0) purchaseOrderCosts.splice(idx, 1);
      purchaseOrderCosts.unshift({
        id: row.id,
        productId,
        unitCost,
        completedAt: new Date(row.updated_at).toISOString(),
      });
    }
  }
}

export async function initOperationsCache(): Promise<void> {
  if (process.env.NODE_ENV === 'test') return;
  resetOperationsCache();
  const rows = await prisma.core_operations.findMany({
    where: {
      operation_type: { in: ['QUANTITY_OFFER', 'SALES_COMMISSION', 'PURCHASE_ORDER'] },
    },
    orderBy: { updated_at: 'asc' },
  });
  for (const row of rows) {
    syncOperationIntoCache(row);
  }
}

export function getBestQuantityOfferForLine(productId: string, quantity: number): QuantityOfferRule | null {
  const today = new Date().toISOString().slice(0, 10);
  const matching = quantityOffers.filter((offer) => {
    if (offer.productId !== productId) return false;
    if (offer.status === 'INACTIVE' || offer.status === 'CANCELLED') return false;
    if (quantity < offer.minQuantity) return false;
    if (offer.validFrom && today < offer.validFrom) return false;
    if (offer.validTo && today > offer.validTo) return false;
    return true;
  });
  if (matching.length === 0) return null;
  matching.sort((a, b) => b.discountPercent - a.discountPercent || b.offerQuantity - a.offerQuantity);
  return matching[0];
}

export function getSalespersonCommissionRate(salesRepId: string, defaultRate = 0.02): number {
  const rule = commissionRules.get(salesRepId);
  if (!rule) return defaultRate;
  return Number((rule.commissionRatePercent / 100).toFixed(4));
}

export function getLatestPurchaseOrderUnitCost(productId: string): number | null {
  const match = purchaseOrderCosts.find((c) => c.productId === productId);
  return match ? match.unitCost : null;
}

export function listActiveQuantityOffers(): QuantityOfferRule[] {
  const today = new Date().toISOString().slice(0, 10);
  return quantityOffers.filter((offer) => {
    if (offer.status === 'INACTIVE' || offer.status === 'CANCELLED') return false;
    if (offer.validFrom && today < offer.validFrom) return false;
    if (offer.validTo && today > offer.validTo) return false;
    return true;
  });
}
