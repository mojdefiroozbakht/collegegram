import { z } from 'zod';

const postIdSchema = z
  .string()
  .regex(/^\d{1,10}$/, 'شناسه پست نامعتبر است.')
  .transform(Number)
  .pipe(
    z
      .number()
      .int()
      .min(1, { message: 'شناسه پست باید مثبت باشد.' })
      .max(2_147_483_647, { message: 'شناسه پست نامعتبر است.' }),
  );

export const postIdParamsSchema = z.object({
  postId: postIdSchema,
});

export type PostIdParams = z.infer<typeof postIdParamsSchema>;