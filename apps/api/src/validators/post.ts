import { z } from 'zod';

const queryInteger = z
  .string()
  .regex(/^\d+$/, 'باید یک عدد صحیح نامنفی باشد.')
  .transform(Number)
  .pipe(z.number().int());

const queryIntegerWithDefault = (defaultValue: string) =>
  z.preprocess((value) => (value === undefined ? defaultValue : value), queryInteger);

export const listPostsQuerySchema = z.object({
  limit: queryIntegerWithDefault('12').pipe(
    z.number()
      .min(1, { message: 'limit حداقل 1 است.' })
      .max(50, { message: 'limit حداکثر 50 است.' }),
  ),

  offset: queryIntegerWithDefault('0').pipe(
    z.number().min(0, { message: 'offset نمی‌تواند منفی باشد.' }),
  ),
});

export type ListPostsQuery = z.infer<typeof listPostsQuerySchema>;
const formBoolean = z
  .enum(['true', 'false'], { message: 'مقدار باید true یا false باشد.' })
  .optional()
  .transform((value) => value === 'true');

const tagList = z
  .preprocess(
    (value) => {
      const raw = Array.isArray(value) ? value.join(',') : typeof value === 'string' ? value : '';
      return raw
        .split(/[,\s]+/)
        .map((tag) => tag.replace(/^#+/, '').trim())
        .filter((tag) => tag.length > 0);
    },
    z
      .array(z.string().max(50, { message: 'هر تگ حداکثر ۵۰ کاراکتر باشد.' }))
      .max(30, { message: 'حداکثر ۳۰ تگ می‌توانی بگذاری.' }),
  );

export const createPostSchema = z.object({
  caption: z
    .string()
    .trim()
    .max(2200, { message: 'کپشن حداکثر ۲۲۰۰ کاراکتر باشد.' })
    .optional()
    .transform((value) => (value ? value : null)),
  tags: tagList,
  closeFriendsOnly: formBoolean,
  commentsDisabled: formBoolean,
});

export type CreatePostInput = z.infer<typeof createPostSchema>;


const feedCursor = z
  .string({ message: 'cursor باید یک عدد صحیح مثبت باشد.' })
  .regex(/^\d{1,10}$/, { message: 'cursor باید یک عدد صحیح مثبت باشد.' })
  .transform(Number)
  .pipe(
    z
      .number()
      .int()
      .min(1, { message: 'cursor باید یک عدد صحیح مثبت باشد.' })
      .max(2_147_483_647, { message: 'cursor نامعتبر است.' }),
  );

export const feedQuerySchema = z.object({
  limit: queryIntegerWithDefault('10').pipe(
    z
      .number()
      .min(1, { message: 'limit حداقل 1 است.' })
      .max(40, { message: 'limit حداکثر 40 است.' }),
  ),
  cursor: feedCursor.optional(),
});

export type FeedQuery = z.infer<typeof feedQuerySchema>;

export const publicIdParamsSchema = z.object({
  publicId: z
    .string()
    .length(21, { message: 'شناسه پست نامعتبر است.' })
    .regex(/^[A-Za-z0-9_-]+$/, { message: 'شناسه پست نامعتبر است.' }),
});

export type PublicIdParams = z.infer<typeof publicIdParamsSchema>;