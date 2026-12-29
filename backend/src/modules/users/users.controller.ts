import { Request, Response, NextFunction } from 'express';
import {
  createUserService,
  deleteUserService,
  getUserByIdService,
  listUsersService,
  updateUserService,
} from './users.service';
import { sendSuccess } from '../../utils/response';

export async function createUserController(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await createUserService(req.body, req.user!.userId);
    sendSuccess(res, user, 'User created successfully', 201);
  } catch (err) {
    next(err);
  }
}

export function listUsersController(req: Request, res: Response, next: NextFunction) {
  try {
    const users = listUsersService({
      search: req.query.search as string | undefined,
      role: req.query.role as string | undefined,
      status: req.query.status as string | undefined,
    });
    sendSuccess(res, users, 'Users retrieved');
  } catch (err) {
    next(err);
  }
}

export function getUserController(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getUserByIdService(String(req.params.id));
    sendSuccess(res, user, 'User retrieved');
  } catch (err) {
    next(err);
  }
}

export async function updateUserController(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await updateUserService(String(req.params.id), req.body, req.user!.userId);
    sendSuccess(res, user, 'User updated successfully');
  } catch (err) {
    next(err);
  }
}

export async function assignRoleController(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await updateUserService(
      String(req.params.id),
      { role: req.body.role },
      req.user!.userId
    );
    sendSuccess(res, user, 'User role updated');
  } catch (err) {
    next(err);
  }
}

export async function updateStatusController(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await updateUserService(
      String(req.params.id),
      { status: req.body.status },
      req.user!.userId
    );
    sendSuccess(res, user, `User status updated to ${req.body.status}`);
  } catch (err) {
    next(err);
  }
}

export function deleteUserController(req: Request, res: Response, next: NextFunction) {
  try {
    deleteUserService(String(req.params.id), req.user!.userId);
    sendSuccess(res, null, 'User deleted successfully');
  } catch (err) {
    next(err);
  }
}
