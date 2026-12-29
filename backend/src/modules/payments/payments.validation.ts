import { z } from 'zod';

export const recordPaymentSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.number().positive('Payment amount must be positive'),
  method: z.enum(['BANK_TRANSFER', 'NEFT_RTGS', 'UPI_CORPORATE', 'CHEQUE']),
  reference: z.string().optional(),
});

export const recordRefundSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.number().positive('Refund amount must be positive'),
  method: z.enum(['BANK_TRANSFER', 'NEFT_RTGS', 'UPI_CORPORATE', 'CHEQUE']),
  reference: z.string().optional(),
});
