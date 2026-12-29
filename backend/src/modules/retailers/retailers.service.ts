import { store } from '../../mock-data/store';
import { AuthPayload, Retailer } from '../../types';
import { AppError } from '../../utils/errors';
import { generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';

export function listRetailersService(actor: AuthPayload) {
  if (actor.role === 'SALES') {
    return store.retailers.filter((r) => r.assignedSalesRepId === actor.userId);
  }
  if (actor.role === 'DEALER') {
    return store.retailers.filter((r) => r.linkedDealerId === actor.dealerId);
  }
  return store.retailers;
}

export function getRetailerByIdService(id: string, actor: AuthPayload) {
  const retailer = store.retailers.find((r) => r.id === id);
  if (!retailer) throw new AppError('Retailer not found.', 404);
  if (actor.role === 'SALES' && retailer.assignedSalesRepId !== actor.userId) {
    throw new AppError('Forbidden: retailer is not assigned to you.', 403);
  }
  if (actor.role === 'DEALER' && retailer.linkedDealerId !== actor.dealerId) {
    throw new AppError('Forbidden: retailer does not belong to your account.', 403);
  }
  return retailer;
}

export function createRetailerService(
  input: Omit<Retailer, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
  actor: AuthPayload
) {
  if (input.linkedDealerId) {
    const dealer = store.dealers.find((d) => d.id === input.linkedDealerId);
    if (!dealer) throw new AppError('Linked dealer not found.', 404);
  }

  const now = new Date().toISOString();
  const retailer: Retailer = {
    id: generateId('RTL'),
    ...input,
    assignedSalesRepId: input.assignedSalesRepId || (actor.role === 'SALES' ? actor.userId : undefined),
    status: 'Active',
    createdAt: now,
    updatedAt: now,
  };
  store.retailers.unshift(retailer);
  logActivity(actor.userId, actor.role, 'CREATE_RETAILER', 'Retailer', retailer.id, `Registered ${retailer.storeName}`);
  return retailer;
}

export function updateRetailerService(id: string, updates: Partial<Retailer>, actor: AuthPayload) {
  const retailer = getRetailerByIdService(id, actor);
  if (updates.linkedDealerId) {
    const dealer = store.dealers.find((d) => d.id === updates.linkedDealerId);
    if (!dealer) throw new AppError('Linked dealer not found.', 404);
  }
  Object.assign(retailer, updates, { updatedAt: new Date().toISOString() });
  logActivity(actor.userId, actor.role, 'UPDATE_RETAILER', 'Retailer', id, `Updated retailer ${retailer.storeName}`);
  return retailer;
}
