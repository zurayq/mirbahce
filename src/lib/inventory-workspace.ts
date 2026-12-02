import Decimal from 'decimal.js';
import { z } from 'zod';
import { id, money, slug } from './model';

const quantity = z.number().int().min(0).max(100_000_000);
const packageSize = quantity.min(1);
export const workspaceRow = z.object({
  id,
  variant: slug.or(z.literal('')),
  price: z.object({ before: money.nullable(), after: money.nullable(), inherited: money.nullable().optional() }).optional(),
  stock: z.object({
    before: quantity.nullable(), after: quantity.nullable(),
    threshold: quantity, tracking: z.boolean(), exact: z.boolean(),
    baseline: z.object({ threshold: quantity, tracking: z.boolean(), exact: z.boolean() }),
  }).optional(),
  pack: z.object({ before: packageSize.nullable(), after: packageSize.nullable() }).optional(),
}).refine(row => row.price || row.stock || row.pack);
export const workspaceAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('save'), changes: z.array(workspaceRow).min(1).max(1500) }),
  z.object({ action: z.literal('restore'), id }),
]);
export type WorkspaceChange = z.infer<typeof workspaceRow>;
export const maxPrice = '9999999999.99';

export function normalizePrice(value: string) {
  const input = value.trim().replace(',', '.');
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(input)) return null;
  return new Decimal(input).toFixed(2);
}

export function adjustPrice(price: string, amount: string, direction: 1 | -1, percentage: boolean) {
  const base = new Decimal(price);
  const change = new Decimal(amount).times(direction);
  const result = percentage ? base.times(change.div(100).plus(1)) : base.plus(change);
  return Decimal.max(0, Decimal.min(maxPrice, result)).toFixed(2, Decimal.ROUND_HALF_UP);
}
