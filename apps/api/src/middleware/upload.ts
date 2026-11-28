import multer from 'multer';
import type { RequestHandler } from 'express';
import { AppError } from './errors.js';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const POST_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const POST_MAX_FILES = 10;


const imagesOnly: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (IMAGE_TYPES.includes(file.mimetype)) {
    cb(null, true);
    return;
  }
  cb(new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'فقط عکس jpg، png یا webp قابل قبول است.'));
};

function withUploadErrors(
  handler: RequestHandler,
  fieldName: string,
  tooLargeMessage: string,
  tooManyMessage: string,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, (err?: unknown) => {
      if (!err) return next();
      if (err instanceof AppError) return next(err);

      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError(413, 'FILE_TOO_LARGE', tooLargeMessage));
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE' && err.field !== fieldName) {
          return next(new AppError(400, 'BAD_UPLOAD', `فایل باید با نام فیلد «${fieldName}» فرستاده شود.`));
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(new AppError(400, 'TOO_MANY_FILES', tooManyMessage));
        }
        return next(new AppError(400, 'BAD_UPLOAD', 'آپلود فایل با مشکل مواجه شد.'));
      }

      return next(err);
    });
  };
}

export const postMediaUpload = withUploadErrors(
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: POST_IMAGE_MAX_BYTES, files: POST_MAX_FILES },
    fileFilter: imagesOnly,
  }).array('media', POST_MAX_FILES),
  'media',
  'هر عکس حداکثر ۱۰ مگابایت باشد.',
  'حداکثر ۱۰ عکس می‌توانی بفرستی.',
);

export const STORY_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

export const storyUpload = withUploadErrors(
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: STORY_IMAGE_MAX_BYTES, files: 1, fields: 6, fieldSize: 10_000 },
    fileFilter: imagesOnly,
  }).single('media'),
  'media',
  'عکس استوری حداکثر ۱۰ مگابایت باشد.',
  'برای هر استوری فقط یک عکس',
);

export const CHAT_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

// همین middleware روی مسیر ارسال پیام هم می‌نشیند؛ multer درخواست‌های غیر multipart (JSON) را بدون دست‌زدن رد می‌کند.
export const chatImageUpload = withUploadErrors(
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: CHAT_IMAGE_MAX_BYTES, files: 1, fields: 6, fieldSize: 10_000 },
    fileFilter: imagesOnly,
  }).single('media'),
  'media',
  'عکس پیام حداکثر ۱۰ مگابایت باشد.',
  'در هر پیام فقط یک عکس می‌توانی بفرستی.',
);

export const avatarUpload = withUploadErrors(
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: AVATAR_MAX_BYTES, files: 1 },
    fileFilter: imagesOnly,
  }).single('avatar'),
  'avatar',
  'عکس پروفایل حداکثر ۵ مگابایت باشد.',
  'فقط یک عکس می‌توانی بفرستی.',
);
