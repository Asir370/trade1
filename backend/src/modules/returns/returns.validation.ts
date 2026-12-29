import { z } from 'zod';

export const createReturnSchema = z.object({
  orderId: z.string().min(1),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive(),
        reason: z.string().min(3),
      })
    )
    .min(1),
});

export const reviewReturnSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
});
