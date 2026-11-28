import { z } from 'zod';
import { normalizeSearchText } from '../services/searchText.js';

const queryInteger = z
  .string()
  .regex(/^\d+$/, 'باید یک عدد صحیح نامنفی باشد.')
  .transform(Number)
  .pipe(z.number().int());

const withDefault = (defaultValue: string) =>
  z.preprocess((value) => (value === undefined ? defaultValue : value), queryInteger);

// id ستون integer (int4) است
const cursorSchema = queryInteger.pipe(
  z.number().min(1, { message: 'cursor نامعتبر است.' }).max(2147483647, { message: 'cursor نامعتبر است.' }),
);

export const exploreQuerySchema = z.object({
  limit: withDefault('12').pipe(
    z.number().min(1, { message: 'limit حداقل 1 است.' }).max(50, { message: 'limit حداکثر 50 است.' }),
  ),
  cursor: cursorSchema.optional(),
});

export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(50, { message: 'متن جست‌وجو حداکثر ۵۰ کاراکتر باشد.' })
    .optional()
    .transform((value) => normalizeSearchText(value ?? '')),
  limit: withDefault('10').pipe(
    z.number().min(1, { message: 'limit حداقل 1 است.' }).max(20, { message: 'limit حداکثر 20 است.' }),
  ),
});

export type ExploreQuery = z.infer<typeof exploreQuerySchema>;
export type SearchQuery = z.infer<typeof searchQuerySchema>;
