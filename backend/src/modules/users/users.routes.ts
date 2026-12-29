import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  assignRoleController,
  createUserController,
  deleteUserController,
  getUserController,
  listUsersController,
  updateStatusController,
  updateUserController,
} from './users.controller';
import {
  assignRoleSchema,
  createUserSchema,
  updateStatusSchema,
  updateUserSchema,
} from './users.validation';

const router = Router();

router.use(authenticate, authorizeRoles('ADMIN'));

router.post('/', validateBody(createUserSchema), createUserController);
router.get('/', listUsersController);
router.get('/:id', getUserController);
router.patch('/:id', validateBody(updateUserSchema), updateUserController);
router.patch('/:id/role', validateBody(assignRoleSchema), assignRoleController);
router.patch('/:id/status', validateBody(updateStatusSchema), updateStatusController);
router.delete('/:id', deleteUserController);

export default router;
