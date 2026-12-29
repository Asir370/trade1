import { z } from 'zod';

export const createDealerSchema = z.object({
  name: z.string().min(2),
  contactPerson: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(6),
  address: z.string().min(3),
  region: z.string().min(2),
  tier: z.enum(['Platinum', 'Gold', 'Silver']),
  creditLimit: z.number().nonnegative(),
  priceListId: z.string().optional(),
  assignedSalesRepId: z.string().optional(),
});

export const updateDealerSchema = createDealerSchema.partial().extend({
  status: z.enum(['Active', 'On Hold', 'Inactive']).optional(),
  assignedSalesRepId: z.string().nullable().optional(),
  priceListId: z.string().nullable().optional(),
});

export const assignSalesRepSchema = z.object({
  salesRepId: z.string().min(1),
});

export const setCreditLimitSchema = z.object({
  creditLimit: z.number().nonnegative(),
});

export const assignPriceListSchema = z.object({
  priceListId: z.string().min(1),
});
