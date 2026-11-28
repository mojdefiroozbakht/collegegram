
import { z } from 'zod';

const commentIdSchema = z
  .string()
  .regex(/^\d{1,10}$/, 'شناسه کامنت نامعتبر است.')
  .transform(Number)
  .pipe(
    z
      .number()
      .int()
      .min(1, { message: 'شناسه کامنت باید مثبت باشد.' })
      .max(2_147_483_647, { message: 'شناسه کامنت نامعتبر است.' }),
  );

export const commentIdParamsSchema = z.object({
  commentId: commentIdSchema,
});

export type CommentIdParams = z.infer<typeof commentIdParamsSchema>;
