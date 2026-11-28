
import { z } from 'zod';

export const COMMENT_MAX = 1000;

export const commentIdParamsSchema = z.object({
  commentId: z.coerce
    .number()
    .int()
    .positive({ message: 'شناسه‌ی دیدگاه معتبر نیست.' }),
});

export const createCommentSchema = z.object({
  body: z
    .string({ message: 'متن دیدگاه را بنویس.' })
    .trim()
    .min(1, { message: 'متن دیدگاه را بنویس.' })
    .max(COMMENT_MAX, {
      message: 'دیدگاه حداکثر ۱۰۰۰ کاراکتر باشد.',
    }),

  parentId: z.number().int().positive().nullish(),
});

export type CreateCommentInput = z.infer<
  typeof createCommentSchema
>;
