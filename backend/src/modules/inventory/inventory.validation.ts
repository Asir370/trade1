import { z } from 'zod';

export const adjustStockSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  quantityDelta: z.number().int().refine((v) => v !== 0, 'Delta cannot be zero'),
  reason: z.string().min(3),
});
