import { store } from '../../mock-data/store';
import { AuthPayload, PriceList, Promotion } from '../../types';
import { AppError } from '../../utils/errors';
import { generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';
import { listActiveQuantityOffers } from '../operations/operations.cache';

export function listPriceListsService() {
  return {
    priceLists: store.priceLists,
    dealerSpecificPrices: store.dealerProductPrices,
    promotions: store.promotions,
    quantityOffers: listActiveQuantityOffers(),
  };
}

export function createPriceListService(
  input: Omit<PriceList, 'id' | 'createdAt' | 'updatedAt'>,
  actor: AuthPayload
) {
  const now = new Date().toISOString();
  const pl: PriceList = {
    id: generateId('PL'),
    ...input,
    createdAt: now,
    updatedAt: now,
  };
  store.priceLists.unshift(pl);
  logActivity(actor.userId, actor.role, 'CREATE_PRICE_LIST', 'PriceList', pl.id, `Created ${pl.name} (${pl.discountPercent}% off)`);
  return pl;
}

export function setDealerProductPriceService(
  input: { dealerId: string; productId: string; customPrice: number },
  actor: AuthPayload
) {
  const dealer = store.dealers.find((d) => d.id === input.dealerId);
  if (!dealer) throw new AppError('Dealer not found.', 404);
  const product = store.products.find((p) => p.id === input.productId);
  if (!product) throw new AppError('Product not found.', 404);
  if (input.customPrice > product.mrp) {
    throw new AppError(`Custom price (${input.customPrice}) cannot exceed MRP (${product.mrp}).`, 400);
  }

  const existing = store.dealerProductPrices.find(
    (dp) => dp.dealerId === input.dealerId && dp.productId === input.productId
  );
  if (existing) {
    existing.customPrice = input.customPrice;
  } else {
    store.dealerProductPrices.push(input);
  }
  logActivity(
    actor.userId,
    actor.role,
    'SET_DEALER_PRICE',
    'Pricing',
    `${input.dealerId}:${input.productId}`,
    `Set custom price ${input.customPrice} for ${dealer.name}`
  );
  return input;
}

export function createPromotionService(
  input: Omit<Promotion, 'id' | 'active'>,
  actor: AuthPayload
) {
  const codeUpper = input.code.trim().toUpperCase();
  if (store.promotions.some((p) => p.code.toUpperCase() === codeUpper)) {
    throw new AppError(`Promotion code '${codeUpper}' already exists.`, 409);
  }
  const promo: Promotion = {
    id: generateId('PRM'),
    ...input,
    code: codeUpper,
    active: true,
  };
  store.promotions.unshift(promo);
  logActivity(actor.userId, actor.role, 'CREATE_PROMOTION', 'Promotion', promo.id, `Created promo ${promo.code}`);
  return promo;
}

/**
 * Resolves the authoritative unit price for a dealer & product on the backend:
 * 1. Dealer-specific product price override takes highest precedence.
 * 2. Otherwise applies the dealer's assigned active PriceList discount to baseWholesalePrice.
 * 3. Otherwise falls back to baseWholesalePrice.
 */
export function resolveDealerUnitPrice(dealerId: string, productId: string) {
  const dealer = store.dealers.find((d) => d.id === dealerId);
  const product = store.products.find((p) => p.id === productId);
  if (!dealer || !product) {
    throw new AppError('Invalid dealer or product for pricing calculation.', 404);
  }

  const custom = store.dealerProductPrices.find(
    (dp) => dp.dealerId === dealerId && dp.productId === productId
  );
  if (custom) {
    const discountPercent = Number(
      (((product.baseWholesalePrice - custom.customPrice) / product.baseWholesalePrice) * 100).toFixed(2)
    );
    return {
      basePrice: product.baseWholesalePrice,
      appliedUnitPrice: custom.customPrice,
      discountPercent: Math.max(0, discountPercent),
      pricingSource: 'DEALER_CUSTOM_PRICE',
    };
  }

  if (dealer.priceListId) {
    const pl = store.priceLists.find((p) => p.id === dealer.priceListId && p.status === 'Active');
    if (pl) {
      const discounted = Number(
        (product.baseWholesalePrice * (1 - pl.discountPercent / 100)).toFixed(2)
      );
      return {
        basePrice: product.baseWholesalePrice,
        appliedUnitPrice: discounted,
        discountPercent: pl.discountPercent,
        pricingSource: `PRICE_LIST:${pl.name}`,
      };
    }
  }

  return {
    basePrice: product.baseWholesalePrice,
    appliedUnitPrice: product.baseWholesalePrice,
    discountPercent: 0,
    pricingSource: 'BASE_WHOLESALE',
  };
}
