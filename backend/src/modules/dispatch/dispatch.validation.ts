import { z } from 'zod';

export const createDispatchSchema = z.object({
  orderId: z.string().min(1),
  vehicleNumber: z.string().min(3),
  driverName: z.string().min(2),
  driverPhone: z.string().min(6),
});

export const updateDispatchStatusSchema = z.object({
  status: z.enum(['PACKED', 'IN_TRANSIT', 'DELIVERED', 'FAILED']),
  failureReason: z.string().optional(),
});
