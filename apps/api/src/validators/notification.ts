
import { z } from 'zod';

const queryInteger = z
  .string()
  .regex(/^\d+$/, 'باید یک عدد صحیح نامنفی باشد.')
  .transform(Number)
  .pipe(z.number().int().max(2_147_483_647));

const withDefault = (defaultValue: string) =>
  z.preprocess(
    (value) => (value === undefined ? defaultValue : value),
    queryInteger,
  );

const notificationIdSchema = z
  .string()
  .regex(/^\d{1,10}$/, 'شناسه اعلان نامعتبر است.')
  .transform(Number)
  .pipe(
    z
      .number()
      .int()
      .min(1, { message: 'شناسه اعلان باید مثبت باشد.' })
      .max(2_147_483_647, { message: 'شناسه اعلان نامعتبر است.' }),
  );

export const notificationQuerySchema = z.object({
  limit: withDefault('20').pipe(
    z.number().min(1).max(50, {
      message: 'limit باید بین ۱ تا ۵۰ باشد.',
    }),
  ),

  offset: withDefault('0'),

  filter: z.preprocess(
    (value) => (value === 'follows' ? 'following' : value),
    z.enum(['all', 'following', 'likes', 'comments']).default('all'),
  ),
});

export const notificationIdParamsSchema = z.object({
  notificationId: notificationIdSchema,
});

export type NotificationQuery = z.infer<
  typeof notificationQuerySchema
>;

export type NotificationIdParams = z.infer<
  typeof notificationIdParamsSchema
>;
