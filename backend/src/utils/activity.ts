import { store } from '../mock-data/store';
import { UserRole } from '../types';
import { generateId } from './id';

export function logActivity(
  actorId: string,
  actorRole: UserRole | 'SYSTEM',
  action: string,
  entityType: string,
  entityId: string,
  details: string
): void {
  store.activityLogs.unshift({
    id: generateId('ACT'),
    actorId,
    actorRole,
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  });
}
