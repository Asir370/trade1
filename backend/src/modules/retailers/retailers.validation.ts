import { z } from 'zod';

export const createRetailerSchema = z.object({
  storeName: z.string().min(2),
  ownerName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(6),
  city: z.string().min(2),
  address: z.string().min(3),
  linkedDealerId: z.string().optional(),
  assignedSalesRepId: z.string().optional(),
});

export const updateRetailerSchema = createRetailerSchema.partial().extend({
  status: z.enum(['Active', 'Inactive']).optional(),
});
