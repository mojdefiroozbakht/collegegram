import { z } from 'zod';

export const postIdParamsSchema = z.object({
  postId: z.coerce.number().int().positive({ message: 'شناسه‌ی پست معتبر نیست.' }),
});

export const updatePostSchema = z.object({
  commentsDisabled: z.boolean({ message: 'commentsDisabled باید true یا false باشد.' }),
});

export type UpdatePostInput = z.infer<typeof updatePostSchema>;
