import { z } from 'zod';
import { normalizeSearchText } from '../services/searchText.js';
import { hasUnsafeChar, usernameParamSchema } from './story.js';

export const MESSAGE_BODY_MAX = 2000;
const INT4_MAX = 2_147_483_647;

const queryInteger = z
  .string()
  .regex(/^\d+$/, 'باید یک عدد صحیح نامنفی باشد.')
  .transform(Number)
  .pipe(z.number().int());

const withDefault = (defaultValue: string) =>
  z.preprocess((value) => (value === undefined ? defaultValue : value), queryInteger);

// شناسه در JSON عدد است و در multipart رشته.
const idValue = (message: string) =>
  z
    .union([z.number({ message }), z.string({ message }).regex(/^\d{1,10}$/, { message })], { message })
    .transform(Number)
    .pipe(z.number({ message }).int({ message }).min(1, { message }).max(INT4_MAX, { message }));

const idParam = (message: string) =>
  z
    .string({ message })
    .regex(/^\d{1,10}$/, { message })
    .transform(Number)
    .pipe(z.number().int().min(1, { message }).max(INT4_MAX, { message }));

const cursor = queryInteger.pipe(
  z.number().min(1, { message: 'cursor نامعتبر است.' }).max(INT4_MAX, { message: 'cursor نامعتبر است.' }),
);

const searchText = z
  .string()
  .trim()
  .max(50, { message: 'متن جست‌وجو حداکثر ۵۰ کاراکتر باشد.' })
  .optional()
  .transform((value) => normalizeSearchText(value ?? ''));

export const messageBody = z
  .string({ message: 'متن پیام نامعتبر است.' })
  .trim()
  .min(1, { message: 'متن پیام نباید خالی باشد.' })
  .max(MESSAGE_BODY_MAX, { message: `متن پیام حداکثر ${MESSAGE_BODY_MAX} کاراکتر باشد.` })
  .refine((value) => !hasUnsafeChar(value), { message: 'پیام کاراکتر غیرمجاز دارد.' });

export const conversationIdParamSchema = z.object({
  conversationId: idParam('شناسه‌ی گفت‌وگو نامعتبر است.'),
});

export const conversationsQuerySchema = z.object({
  q: searchText,
  limit: withDefault('30').pipe(
    z.number().min(1, { message: 'limit حداقل 1 است.' }).max(50, { message: 'limit حداکثر 50 است.' }),
  ),
  offset: withDefault('0').pipe(z.number().max(INT4_MAX, { message: 'offset نامعتبر است.' })),
});

export const contactsQuerySchema = z.object({
  q: searchText,
  limit: withDefault('20').pipe(
    z.number().min(1, { message: 'limit حداقل 1 است.' }).max(30, { message: 'limit حداکثر 30 است.' }),
  ),
});

export const messagesQuerySchema = z
  .object({
    limit: withDefault('30').pipe(
      z.number().min(1, { message: 'limit حداقل 1 است.' }).max(50, { message: 'limit حداکثر 50 است.' }),
    ),
    before: cursor.optional(),
    after: cursor.optional(),
  })
  .refine((query) => query.before === undefined || query.after === undefined, {
    message: 'before و after را با هم نفرست.',
    path: ['before'],
  });

export const openConversationSchema = z.object({
  username: usernameParamSchema.shape.username,
});

const replyTo = idValue('شناسه‌ی پیام برای پاسخ نامعتبر است.').optional();

// بدنه‌ی JSON برای پیام متنی؛ عکس از طریق multipart (فیلد media) می‌آید و فقط replyToMessageId را همراه دارد.
export const sendTextSchema = z.object({ body: messageBody, replyToMessageId: replyTo });

export const sendImageSchema = z.object({ replyToMessageId: replyTo });

export const markReadSchema = z.object({
  upToMessageId: idValue('شناسه‌ی پیام نامعتبر است.').optional(),
});

export const sharePostSchema = z.object({ username: usernameParamSchema.shape.username });

// Suggestions for the Share Post sheet: at most four post-specific recipients.
export const shareRecipientsQuerySchema = z.object({
  limit: withDefault('4').pipe(
    z.number().min(1, { message: 'limit حداقل 1 است.' }).max(4, { message: 'limit حداکثر 4 است.' }),
  ),
});

export const storyReplySchema = z.object({ body: messageBody });

export const storyIdParamsSchema = z.object({
  storyId: idParam('شناسه‌ی استوری نامعتبر است.'),
});

export type SendTextInput = z.infer<typeof sendTextSchema>;
export type SendImageInput = z.infer<typeof sendImageSchema>;
export type MessagesQuery = z.infer<typeof messagesQuerySchema>;
export type ConversationsQuery = z.infer<typeof conversationsQuerySchema>;
export type ContactsQuery = z.infer<typeof contactsQuerySchema>;
export type ShareRecipientsQuery = z.infer<typeof shareRecipientsQuerySchema>;
