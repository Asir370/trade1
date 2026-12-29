import { z } from 'zod';

export const createOrderSchema = z.object({
  dealerId: z.string().min(1).optional(),
  warehouseId: z.string().min(1).default('WH-1001'),
  promoCode: z.string().optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, 'At least one order item is required'),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'PROCESSING', 'CANCELLED']),
});
