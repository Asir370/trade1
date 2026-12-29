import { z } from 'zod';

export const operationType = z.enum([
  'BULK_ORDER', 'RETAILER_SELF_ORDER', 'PURCHASE_ORDER', 'QUANTITY_OFFER', 'DELIVERY_ROUTE',
  'SALES_TERRITORY', 'PICKING_LIST', 'PURCHASE_RETURN', 'SALES_TARGET', 'SALES_COMMISSION',
]);

export const createOperationSchema = z.object({
  operationType,
  referenceId: z.string().trim().min(1).optional(),
  status: z.string().trim().min(1).default('OPEN'),
  ownerId: z.string().trim().min(1).optional(),
  territory: z.string().trim().min(1).optional(),
  payload: z.record(z.unknown()).default({}),
}).superRefine((input, ctx) => {
  const payload = input.payload;
  const required = (fields: string[]) => fields.forEach((field) => {
    const value = payload[field];
    if (value === undefined || value === null || value === '' || (typeof value === 'number' && value <= 0)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['payload', field], message: `${field} is required.` });
    }
  });
  if (['BULK_ORDER', 'RETAILER_SELF_ORDER'].includes(input.operationType)) required(['partyId', 'productId', 'quantity']);
  if (['PURCHASE_ORDER', 'PURCHASE_RETURN'].includes(input.operationType)) required(['supplierId', 'productId', 'warehouseId', 'quantity']);
  if (input.operationType === 'QUANTITY_OFFER') {
    required(['productId', 'minQuantity']);
    const offerQty = Number(payload.offerQuantity ?? 0);
    const discountPct = Number(payload.discountPercent ?? 0);
    if (offerQty <= 0 && discountPct <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['payload', 'discountPercent'],
        message: 'Provide offerQuantity > 0 or discountPercent > 0.',
      });
    }
  }
  if (input.operationType === 'DELIVERY_ROUTE') required(['routeName', 'territory', 'routeStops']);
  if (input.operationType === 'SALES_TERRITORY') required(['territory', 'ownerId']);
  if (input.operationType === 'PICKING_LIST') required(['orderId', 'warehouseId']);
  if (input.operationType === 'SALES_TARGET') required(['ownerId', 'period', 'targetAmount']);
  if (input.operationType === 'SALES_COMMISSION') required(['ownerId', 'commissionRate']);
});

export const updateOperationSchema = z.object({
  status: z.string().trim().min(1),
  payload: z.record(z.unknown()).optional(),
});
