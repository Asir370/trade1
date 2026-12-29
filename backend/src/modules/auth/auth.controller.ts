import { Request, Response, NextFunction } from 'express';
import { getProfileService, loginService, logoutService } from './auth.service';
import { sendSuccess } from '../../utils/response';

export async function loginController(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body;
    const result = await loginService(email, password);
    sendSuccess(res, result, 'Login successful');
  } catch (err) {
    next(err);
  }
}

export function logoutController(req: Request, res: Response, next: NextFunction) {
  try {
    if (req.token && req.user) {
      logoutService(req.token, req.user.userId, req.user.role);
    }
    sendSuccess(res, null, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
}

export function meController(req: Request, res: Response, next: NextFunction) {
  try {
    const profile = getProfileService(req.user!.userId);
    sendSuccess(res, profile, 'Profile retrieved');
  } catch (err) {
    next(err);
  }
}
