import { z } from 'zod';
import type { PixKeyType } from '@live-show/api-contracts';
import { PIX_KEY_TYPES, isValidPixKey, isValidTaxDocument } from '../utils/pix-key';

// Messages are i18n keys under `organizations`; the form translates them.

export const taxDocumentFormSchema = z.object({
  taxDocument: z.string().refine(isValidTaxDocument, { message: 'payoutTaxDocumentInvalid' }),
  holderName: z.string().trim().min(2, { message: 'payoutHolderNameRequired' }).max(120, { message: 'payoutHolderNameTooLong' }),
});

export type TaxDocumentForm = z.input<typeof taxDocumentFormSchema>;

export const pixKeyFormSchema = z
  .object({
    pixKeyType: z.enum(PIX_KEY_TYPES as [PixKeyType, ...PixKeyType[]]),
    pixKey: z.string(),
  })
  .superRefine((value, ctx) => {
    if (!isValidPixKey(value.pixKeyType, value.pixKey)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['pixKey'], message: 'payoutPixKeyInvalid' });
    }
  });

export type PixKeyForm = z.input<typeof pixKeyFormSchema>;

export const payoutPasswordSchema = z.object({
  password: z.string().min(1, { message: 'payoutPasswordRequired' }),
});

export const payoutCodeSchema = z.object({
  code: z.string().regex(/^\d{6}$/, { message: 'payoutCodeInvalidFormat' }),
});
