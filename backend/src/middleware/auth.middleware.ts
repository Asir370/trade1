import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { store } from '../mock-data/store';
import { AuthPayload } from '../types';
import { AppError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
      token?: string;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required. Provide a Bearer token.', 401));
  }

  const token = authHeader.slice(7).trim();
  if (!token || store.tokenBlacklist.has(token)) {
    return next(new AppError('Invalid or logged-out token.', 401));
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthPayload;
    const user = store.users.find((u) => u.id === decoded.userId);
    if (!user) {
      return next(new AppError('User associated with token no longer exists.', 401));
    }
    if (user.status !== 'Active') {
      return next(new AppError('Account is inactive. Contact an administrator.', 403));
    }

    req.user = {
      userId: user.id,
      email: user.email,
      role: user.role,
      dealerId: user.dealerId,
      retailerId: user.retailerId,
    };
    req.token = token;
    next();
  } catch {
    next(new AppError('Invalid or expired JWT token.', 401));
  }
}
