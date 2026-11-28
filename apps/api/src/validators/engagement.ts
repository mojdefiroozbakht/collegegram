import { z } from 'zod';

export const postIdParamsSchema = z.object({
  postId: z.coerce.number().int().positive({ message: 'شناسه‌ی پست معتبر نیست.' }),
});

const tagList = z.preprocess(
  (value) =>
    Array.isArray(value)
      ? value
          .filter((tag): tag is string => typeof tag === 'string')
          .map((tag) => tag.replace(/^#+/, '').trim())
          .filter((tag) => tag.length > 0)
      : value,
  z
    .array(z.string().max(50, { message: 'هر تگ حداکثر ۵۰ کاراکتر باشد.' }))
    .max(30, { message: 'حداکثر ۳۰ تگ می‌توانی بگذاری.' }),
);

export const updatePostSchema = z
  .object({
    caption: z
      .string({ message: 'توضیح پست باید متن باشد.' })
      .trim()
      .max(2200, { message: 'کپشن حداکثر ۲۲۰۰ کاراکتر باشد.' })
      .transform((value) => (value ? value : null))
      .nullable()
      .optional(),
    tags: tagList.optional(),
    closeFriendsOnly: z.boolean({ message: 'closeFriendsOnly باید true یا false باشد.' }).optional(),
    commentsDisabled: z.boolean({ message: 'commentsDisabled باید true یا false باشد.' }).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'حداقل یک فیلد برای ویرایش بفرست.',
  });

export type UpdatePostInput = z.infer<typeof updatePostSchema>;
