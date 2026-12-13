import { z } from 'zod';

export const currency = z.enum(['PHP','USD','GBP','CHF','EUR','JPY']);
const signedMinor = z.number().int().min(-1e12).max(1e12);
const id = z.string().uuid();
export const accountInput = z.object({
  name: z.string().trim().min(1).max(100),
  institution: z.string().trim().max(100).default(''),
  kind: z.enum(['bank','digital_bank','wallet','cash','savings','investment','other']),
  currency,
  openingMinor: signedMinor,
}).strict();

export const entryInput = z.object({
  kind: z.enum(['income','expense','transfer']),
  currency,
  amountMinor: signedMinor.min(1),
  sourceId: id.nullable(),
  destinationId: id.nullable(),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(500),
  occurredOn: z.string().date(),
  reference: z.string().trim().max(200).default(''),
}).strict().refine(v =>
  (v.kind === 'income' && !v.sourceId && !!v.destinationId) ||
  (v.kind === 'expense' && !!v.sourceId && !v.destinationId) ||
  (v.kind === 'transfer' && !!v.sourceId && !!v.destinationId && v.sourceId !== v.destinationId),
  { message: 'Accounts must match the entry kind; transfers require distinct accounts' });
