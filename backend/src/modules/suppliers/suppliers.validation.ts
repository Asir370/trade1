import { z } from 'zod';

export const createSupplierSchema = z.object({
  name: z.string().min(2),
  category: z.string().min(2),
  contactPerson: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(6),
  address: z.string().min(3),
  leadTimeDays: z.number().int().positive(),
  productIds: z.array(z.string()).default([]),
});

export const updateSupplierSchema = createSupplierSchema.partial().extend({
  status: z.enum(['Active', 'Inactive']).optional(),
});

export const mapProductsSchema = z.object({
  productIds: z.array(z.string().min(1)).min(1),
});

export const recordPurchaseSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
  unitCost: z.number().positive(),
});
