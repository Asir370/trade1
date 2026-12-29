import { store } from '../../mock-data/store';
import { AuthPayload, Dealer } from '../../types';
import { AppError } from '../../utils/errors';
import { generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';

export function listDealersService(actor: AuthPayload) {
  if (actor.role === 'SALES') {
    return store.dealers.filter((d) => d.assignedSalesRepId === actor.userId);
  }
  if (actor.role === 'DEALER') {
    return store.dealers.filter((d) => d.id === actor.dealerId);
  }
  return store.dealers;
}

export function getDealerByIdService(id: string, actor: AuthPayload) {
  const dealer = store.dealers.find((d) => d.id === id);
  if (!dealer) throw new AppError('Dealer not found.', 404);

  if (actor.role === 'SALES' && dealer.assignedSalesRepId !== actor.userId) {
    throw new AppError('Forbidden: dealer is not assigned to you.', 403);
  }
  if (actor.role === 'DEALER' && dealer.id !== actor.dealerId) {
    throw new AppError('Forbidden: you can only access your own dealer profile.', 403);
  }
  return dealer;
}

export function createDealerService(
  input: Omit<Dealer, 'id' | 'outstandingBalance' | 'status' | 'createdAt' | 'updatedAt'>,
  actor: AuthPayload
) {
  const normalizedEmail = input.email.trim().toLowerCase();
  if (store.dealers.some((item) => item.email.trim().toLowerCase() === normalizedEmail)) {
    throw new AppError(`Dealer email '${input.email.trim()}' already exists.`, 409);
  }
  const now = new Date().toISOString();
  const dealer: Dealer = {
    id: generateId('DLR'),
    ...input,
    email: normalizedEmail,
    outstandingBalance: 0,
    status: 'Active',
    createdAt: now,
    updatedAt: now,
  };
  store.dealers.unshift(dealer);
  logActivity(actor.userId, actor.role, 'CREATE_DEALER', 'Dealer', dealer.id, `Registered dealer ${dealer.name}`);
  return dealer;
}

export function updateDealerService(
  id: string,
  updates: Partial<Omit<Dealer, 'assignedSalesRepId' | 'priceListId'>> & {
    assignedSalesRepId?: string | null;
    priceListId?: string | null;
  },
  actor: AuthPayload
) {
  const dealer = getDealerByIdService(id, actor);
  const normalized: Partial<Dealer> = { ...updates } as Partial<Dealer>;
  if (updates.email !== undefined) {
    const normalizedEmail = updates.email.trim().toLowerCase();
    const duplicate = store.dealers.find(
      (item) => item.id !== id && item.email.trim().toLowerCase() === normalizedEmail
    );
    if (duplicate) {
      throw new AppError(`Dealer email '${updates.email.trim()}' already exists.`, 409);
    }
    normalized.email = normalizedEmail;
  }
  if ('assignedSalesRepId' in updates) {
    const nextRepId = updates.assignedSalesRepId?.trim();
    if (!nextRepId) {
      normalized.assignedSalesRepId = undefined;
    } else {
      const rep = store.users.find((u) => u.id === nextRepId && u.role === 'SALES');
      if (!rep) throw new AppError('Valid SALES user not found.', 404);
      normalized.assignedSalesRepId = nextRepId;
    }
  }
  if ('priceListId' in updates) {
    const nextPlId = updates.priceListId?.trim();
    if (!nextPlId) {
      normalized.priceListId = undefined;
    } else {
      const pl = store.priceLists.find((p) => p.id === nextPlId);
      if (!pl) throw new AppError('Price list not found.', 404);
      normalized.priceListId = nextPlId;
    }
  }
  Object.assign(dealer, normalized, { updatedAt: new Date().toISOString() });
  if ('assignedSalesRepId' in updates) {
    const nextRepId = normalized.assignedSalesRepId;
    for (const order of store.orders) {
      if (order.dealerId === dealer.id) {
        order.salesRepId = nextRepId;
        order.updatedAt = new Date().toISOString();
      }
    }
  }
  logActivity(actor.userId, actor.role, 'UPDATE_DEALER', 'Dealer', dealer.id, `Updated dealer ${dealer.name}`);
  return dealer;
}

export function assignSalesRepService(dealerId: string, salesRepId: string, actor: AuthPayload) {
  const dealer = store.dealers.find((d) => d.id === dealerId);
  if (!dealer) throw new AppError('Dealer not found.', 404);

  const rep = store.users.find((u) => u.id === salesRepId && u.role === 'SALES');
  if (!rep) throw new AppError('Valid SALES user not found.', 404);

  dealer.assignedSalesRepId = salesRepId;
  dealer.updatedAt = new Date().toISOString();
  logActivity(actor.userId, actor.role, 'ASSIGN_SALES_REP', 'Dealer', dealerId, `Assigned rep ${rep.fullName}`);
  return dealer;
}

export function setCreditLimitService(dealerId: string, creditLimit: number, actor: AuthPayload) {
  const dealer = store.dealers.find((d) => d.id === dealerId);
  if (!dealer) throw new AppError('Dealer not found.', 404);
  dealer.creditLimit = creditLimit;
  dealer.updatedAt = new Date().toISOString();
  logActivity(actor.userId, actor.role, 'SET_CREDIT_LIMIT', 'Dealer', dealerId, `Credit limit set to ${creditLimit}`);
  return dealer;
}

export function assignPriceListService(dealerId: string, priceListId: string, actor: AuthPayload) {
  const dealer = store.dealers.find((d) => d.id === dealerId);
  if (!dealer) throw new AppError('Dealer not found.', 404);
  const pl = store.priceLists.find((p) => p.id === priceListId);
  if (!pl) throw new AppError('Price list not found.', 404);

  dealer.priceListId = priceListId;
  dealer.updatedAt = new Date().toISOString();
  logActivity(actor.userId, actor.role, 'ASSIGN_PRICE_LIST', 'Dealer', dealerId, `Assigned price list ${pl.name}`);
  return dealer;
}

export function getDealerOrdersService(dealerId: string, actor: AuthPayload) {
  getDealerByIdService(dealerId, actor);
  return store.orders.filter((o) => o.dealerId === dealerId);
}

export function getDealerBalanceService(dealerId: string, actor: AuthPayload) {
  const dealer = getDealerByIdService(dealerId, actor);
  const invoices = store.invoices.filter((i) => i.dealerId === dealerId);
  const calculatedOutstanding = invoices.reduce((sum, i) => sum + i.outstandingAmount, 0);
  return {
    dealerId: dealer.id,
    dealerName: dealer.name,
    creditLimit: dealer.creditLimit,
    outstandingBalance: calculatedOutstanding,
    availableCredit: Math.max(0, dealer.creditLimit - calculatedOutstanding),
    invoices,
  };
}
