export const errorMessages: Record<string, string> = {
  INVALID_CREDENTIALS: 'نام کاربری/ایمیل یا گذرواژه درست نیست.',
  EMAIL_NOT_VERIFIED: 'ایمیل شما هنوز تأیید نشده است.',
  EMAIL_TAKEN: 'این ایمیل قبلاً ثبت شده است.',
  USERNAME_TAKEN: 'این نام کاربری قبلاً گرفته شده است.',
  VALIDATION_ERROR: 'لطفاً خطاهای فرم را برطرف کنید.',
  OTP_INVALID: 'کد اشتباه است.',
  OTP_EXPIRED: 'کد منقضی شده؛ کد جدید بگیرید.',
  OTP_TOO_MANY_ATTEMPTS: 'تلاش‌های زیادی انجام شد؛ کد جدید بگیرید.',
  OTP_RESEND_TOO_SOON: 'کمی صبر کنید و دوباره تلاش کنید.',
  TOO_MANY_REQUESTS: 'درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.',
  TOO_MANY_LOGIN_ATTEMPTS: 'تلاش‌های ورود زیاد بود؛ کمی بعد دوباره تلاش کنید.',
  UNAUTHENTICATED: 'ابتدا وارد شوید.',
  USER_NOT_FOUND: 'حساب کاربری پیدا نشد.',
  POST_NOT_FOUND: 'این پست پیدا نشد.',
  PRIVATE_ACCOUNT: 'این حساب خصوصی است.',
  NETWORK_ERROR: 'ارتباط با سرور برقرار نشد.',
  FILE_TOO_LARGE: 'هر عکس حداکثر ۱۰ مگابایت باشد.',
  UNSUPPORTED_MEDIA_TYPE: 'فقط عکس jpg، png یا webp قابل قبول است.',
  NO_MEDIA: 'حداقل یک عکس انتخاب کن.',
  TOO_MANY_FILES: 'حداکثر ۱۰ عکس می‌توانی بفرستی.',
  BAD_UPLOAD: 'آپلود فایل با مشکل مواجه شد.',
  STORY_LIMIT: 'تعداد استوری‌های فعال به حداکثر رسیده است.',
  STORY_NOT_FOUND: 'استوری پیدا نشد.',
  CONVERSATION_NOT_FOUND: 'گفت‌وگو پیدا نشد.',
  MESSAGE_NOT_FOUND: 'پیام پیدا نشد.',
  CANNOT_MESSAGE_SELF: 'نمی‌توانی به خودت پیام بدهی.',
  NOT_POST_OWNER: 'فقط نویسنده‌ی پست می‌تواند آن را ویرایش یا حذف کند.',
 
};

export function messageFor(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  return (code && errorMessages[code]) || 'مشکلی پیش آمد؛ دوباره تلاش کنید.';
}
