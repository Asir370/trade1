import { z } from 'zod';

const roleEnum = z.enum(['ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER']);
const statusEnum = z.enum(['Active', 'Inactive']);

export const createUserSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phoneNumber: z.string().min(6, 'Phone number is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: roleEnum,
  territory: z.string().optional(),
  dealerId: z.string().optional(),
  retailerId: z.string().optional(),
});

export const updateUserSchema = z.object({
  fullName: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phoneNumber: z.string().min(6).optional(),
  password: z.string().min(6).optional(),
  role: roleEnum.optional(),
  status: statusEnum.optional(),
  territory: z.string().optional(),
  dealerId: z.string().optional(),
  retailerId: z.string().optional(),
});

export const assignRoleSchema = z.object({
  role: roleEnum,
});

export const updateStatusSchema = z.object({
  status: statusEnum,
});
