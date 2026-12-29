import { z } from 'zod';

export const createProductSchema = z.object({
  sku: z.string().trim().min(2),
  name: z.string().trim().min(2),
  category: z.string().trim().min(2),
  description: z.string().default(''),
  unit: z.string().trim().min(1).default('Units'),
  baseWholesalePrice: z.number().positive(),
  unitCost: z.number().min(0).optional(),
  mrp: z.number().positive(),
  taxRate: z.number().min(0).max(50).default(18),
  reorderLevel: z.number().int().min(0).default(50),
  supplierId: z.string().trim().optional().nullable(),
  initialStockQty: z.number().int().min(0).default(0),
});

export const updateProductSchema = createProductSchema.partial().extend({
  status: z.enum(['Active', 'Discontinued']).optional(),
});

export const bulkCreateProductsSchema = z.object({
  products: z.array(
    z.object({
      sku: z.string().trim().min(1),
      name: z.string().trim().min(1),
      category: z.string().trim().min(1),
      description: z.string().optional().default(''),
      unit: z.string().trim().optional().default('Units'),
      baseWholesalePrice: z.number().positive(),
      unitCost: z.number().min(0).optional(),
      mrp: z.number().positive().optional(),
      taxRate: z.number().min(0).max(50).optional().default(0),
      reorderLevel: z.number().int().min(0).optional().default(50),
      supplier: z.string().trim().optional(),
      supplierId: z.string().trim().optional(),
      initialStockQty: z.number().int().min(0).optional().default(0),
    })
  ).min(1).max(2000),
});

export const importExcelProductsSchema = z.object({
  fileName: z.string().optional(),
  base64: z.string().min(10),
});
