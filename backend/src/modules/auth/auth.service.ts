import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { store } from '../../mock-data/store';
import { AuthPayload, User } from '../../types';
import { AppError } from '../../utils/errors';
import { logActivity } from '../../utils/activity';

export function sanitizeUser(user: User) {
  const { passwordHash: _removed, ...safe } = user;
  return safe;
}

export async function loginService(email: string, password: string) {
  const normalized = email.trim().toLowerCase();
  const user = store.users.find((u) => u.email.toLowerCase() === normalized);

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.status !== 'Active') {
    throw new AppError('Your account is inactive. Please contact Admin.', 403);
  }

  const validPassword = await bcrypt.compare(password, user.passwordHash);
  if (!validPassword) {
    throw new AppError('Invalid email or password.', 401);
  }

  user.lastLogin = new Date().toISOString();
  user.updatedAt = user.lastLogin;

  const payload: AuthPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    dealerId: user.dealerId,
    retailerId: user.retailerId,
  };

  const token = jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });

  logActivity(user.id, user.role, 'LOGIN', 'User', user.id, `User ${user.email} logged in`);

  return {
    token,
    user: sanitizeUser(user),
  };
}

export function logoutService(token: string, userId: string, role: User['role']) {
  store.tokenBlacklist.add(token);
  logActivity(userId, role, 'LOGOUT', 'User', userId, 'User logged out');
}

export function getProfileService(userId: string) {
  const user = store.users.find((u) => u.id === userId);
  if (!user) {
    throw new AppError('User profile not found.', 404);
  }
  return sanitizeUser(user);
}
