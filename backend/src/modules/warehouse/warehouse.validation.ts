import { z } from 'zod';

export const createWarehouseSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  location: z.string().min(2),
  managerName: z.string().min(2),
  capacityUnits: z.number().int().positive(),
});

export const updateWarehouseSchema = createWarehouseSchema.partial().extend({
  status: z.enum(['Active', 'Inactive']).optional(),
});

export const goodsReceiptSchema = z.object({
  warehouseId: z.string().min(1),
  supplierId: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
});

export const updatePickingSchema = z.object({
  orderId: z.string().min(1),
  warehouseId: z.string().min(1),
  pickingStatus: z.enum(['PENDING', 'PICKED', 'PACKED']),
});
