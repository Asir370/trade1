import { z } from 'zod';

export const createInvoiceSchema = z.object({
  orderId: z.string().min(1),
  dueDays: z.number().int().min(1).max(180).default(30),
});

export const updateInvoiceStatusSchema = z.object({
  status: z.enum(['UNPAID', 'PARTIAL', 'PAID', 'OVERDUE']),
});
