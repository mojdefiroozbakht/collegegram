import { z } from 'zod';

export const STORY_CAPTION_MAX = 500;
const INT4_MAX = 2_147_483_647;

export function hasUnsafeChar(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code === 0x09 || code === 0x0a || code === 0x0d) continue;
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return true;
    if ((code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069)) return true;
  }
  return false;
}

const formBoolean = z
  .enum(['true', 'false'], { message: 'مقدار باید true یا false باشد.' })
  .optional()
  .transform((value) => value === 'true');

export const createStorySchema = z.object({
  caption: z
    .string()
    .trim()
    .max(STORY_CAPTION_MAX, { message: `توضیح استوری حداکثر ${STORY_CAPTION_MAX} کاراکتر باشد.` })
    .refine((value) => !hasUnsafeChar(value), { message: 'توضیح کاراکتر غیرمجاز دارد.' })
    .optional()
    .transform((value) => (value ? value : null)),
  closeFriendsOnly: formBoolean,
});
export type CreateStoryInput = z.infer<typeof createStorySchema>;

export const storyIdParamSchema = z.object({
  id: z
    .string({ message: 'شناسه نامعتبر است.' })
    .regex(/^\d{1,10}$/, { message: 'شناسه نامعتبر است.' })
    .transform(Number)
    .pipe(z.number().int().min(1, { message: 'شناسه نامعتبر است.' }).max(INT4_MAX, { message: 'شناسه نامعتبر است.' })),
});

export const usernameParamSchema = z.object({
  username: z
    .string({ message: 'نام کاربری نامعتبر است.' })
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.]{3,30}$/, { message: 'نام کاربری نامعتبر است.' }),
});