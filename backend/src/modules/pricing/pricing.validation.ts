import { z } from 'zod';

export const createPriceListSchema = z.object({
  name: z.string().min(2),
  tier: z.enum(['Platinum', 'Gold', 'Silver', 'Standard']),
  discountPercent: z.number().min(0).max(80),
  effectiveFrom: z.string().min(4),
  status: z.enum(['Active', 'Draft']).default('Active'),
});

export const setDealerPriceSchema = z.object({
  dealerId: z.string().min(1),
  productId: z.string().min(1),
  customPrice: z.number().positive(),
});

export const createPromotionSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  discountPercent: z.number().min(1).max(60),
  minOrderAmount: z.number().nonnegative(),
  validFrom: z.string().min(4),
  validTo: z.string().min(4),
});
