import bcrypt from 'bcryptjs';
import { env } from '../../config/env';
import { store } from '../../mock-data/store';
import { AccountStatus, User, UserRole } from '../../types';
import { AppError } from '../../utils/errors';
import { generateId } from '../../utils/id';
import { logActivity } from '../../utils/activity';
import { sanitizeUser } from '../auth/auth.service';

export async function createUserService(
  input: {
    fullName: string;
    email: string;
    phoneNumber: string;
    password: string;
    role: UserRole;
    territory?: string;
    dealerId?: string;
    retailerId?: string;
  },
  actorId: string
) {
  const exists = store.users.some(
    (u) => u.email.toLowerCase() === input.email.trim().toLowerCase()
  );
  if (exists) {
    throw new AppError('A user with this email already exists.', 409);
  }

  const now = new Date().toISOString();
  const passwordHash = await bcrypt.hash(input.password, env.bcryptSaltRounds);

  const newUser: User = {
    id: generateId('USR'),
    fullName: input.fullName.trim(),
    email: input.email.trim(),
    phoneNumber: input.phoneNumber.trim(),
    passwordHash,
    role: input.role,
    status: 'Active',
    territory: input.territory,
    dealerId: input.dealerId,
    retailerId: input.retailerId,
    createdAt: now,
    updatedAt: now,
  };

  store.users.unshift(newUser);
  logActivity(actorId, 'ADMIN', 'CREATE_USER', 'User', newUser.id, `Created user ${newUser.email} (${newUser.role})`);
  return sanitizeUser(newUser);
}

export function listUsersService(filters: {
  search?: string;
  role?: string;
  status?: string;
}) {
  return store.users
    .filter((u) => {
      const q = filters.search?.toLowerCase().trim();
      const matchesSearch =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phoneNumber.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q);
      const matchesRole = !filters.role || u.role === filters.role;
      const matchesStatus = !filters.status || u.status === filters.status;
      return matchesSearch && matchesRole && matchesStatus;
    })
    .map(sanitizeUser);
}

export function getUserByIdService(id: string) {
  const user = store.users.find((u) => u.id === id);
  if (!user) throw new AppError('User not found.', 404);
  return sanitizeUser(user);
}

export async function updateUserService(
  id: string,
  updates: Partial<{
    fullName: string;
    email: string;
    phoneNumber: string;
    password: string;
    role: UserRole;
    status: AccountStatus;
    territory: string;
    dealerId: string;
    retailerId: string;
  }>,
  actorId: string
) {
  const user = store.users.find((u) => u.id === id);
  if (!user) throw new AppError('User not found.', 404);

  if (updates.email) {
    const dup = store.users.some(
      (u) => u.id !== id && u.email.toLowerCase() === updates.email!.trim().toLowerCase()
    );
    if (dup) throw new AppError('Email already in use by another user.', 409);
    user.email = updates.email.trim();
  }

  if (updates.fullName) user.fullName = updates.fullName.trim();
  if (updates.phoneNumber) user.phoneNumber = updates.phoneNumber.trim();
  if (updates.role) user.role = updates.role;
  if (updates.status) user.status = updates.status;
  if (updates.territory !== undefined) user.territory = updates.territory;
  if (updates.dealerId !== undefined) user.dealerId = updates.dealerId;
  if (updates.retailerId !== undefined) user.retailerId = updates.retailerId;
  if (updates.password) {
    user.passwordHash = await bcrypt.hash(updates.password, env.bcryptSaltRounds);
  }
  user.updatedAt = new Date().toISOString();

  logActivity(actorId, 'ADMIN', 'UPDATE_USER', 'User', user.id, `Updated user ${user.email}`);
  return sanitizeUser(user);
}

export function deleteUserService(id: string, actorId: string) {
  if (id === actorId) {
    throw new AppError('Admin cannot delete their own active account.', 400);
  }
  const idx = store.users.findIndex((u) => u.id === id);
  if (idx === -1) throw new AppError('User not found.', 404);
  const [removed] = store.users.splice(idx, 1);
  logActivity(actorId, 'ADMIN', 'DELETE_USER', 'User', id, `Deleted user ${removed.email}`);
}
