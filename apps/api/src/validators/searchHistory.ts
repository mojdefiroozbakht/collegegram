import { z } from "zod";

export const historyBodySchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("QUERY"),
    query: z
      .string({ message: "متن جست‌وجو لازم است." })
      .trim()
      .min(1, { message: "متن جست‌وجو لازم است." })
      .max(50, { message: "متن جست‌وجو حداکثر ۵۰ کاراکتر باشد." }),
  }),
  z.object({
    kind: z.literal("TAG"),
    name: z
      .string({ message: "نام هشتگ لازم است." })
      .trim()
      .min(1, { message: "نام هشتگ لازم است." })
      .max(50, { message: "نام هشتگ حداکثر ۵۰ کاراکتر باشد." }),
  }),
  z.object({
    kind: z.literal("USER"),
    userId: z
      .number({ message: "شناسه‌ی کاربر نامعتبر است." })
      .int({ message: "شناسه‌ی کاربر نامعتبر است." })
      .min(1, { message: "شناسه‌ی کاربر نامعتبر است." })
      .max(2147483647, { message: "شناسه‌ی کاربر نامعتبر است." }),
  }),
]);

export const historyIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d{1,10}$/, { message: "شناسه نامعتبر است." })
    .transform(Number)
    .pipe(
      z
        .number()
        .min(1, { message: "شناسه نامعتبر است." })
        .max(2147483647, { message: "شناسه نامعتبر است." }),
    ),
});

export type HistoryInput = z.infer<typeof historyBodySchema>;
