import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { AppError } from '../middleware/errors.js';

export const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || 'uploads');
export const UPLOAD_URL_PREFIX = '/uploads';

export type UploadFolder = 'avatars' | 'posts' | 'stories' | 'chat';

export type IncomingFile = {
  buffer: Buffer;
  mimetype: string;
};

const MAX_SIDE: Record<UploadFolder, number> = {
  avatars: 512,
  posts: 1440,
  stories: 1920,
  chat: 1440,
};

export async function saveImage(file: IncomingFile, folder: UploadFolder): Promise<string> {
  const dir = path.join(UPLOAD_ROOT, folder);
  await fs.mkdir(dir, { recursive: true });

  const name = `${randomUUID()}.webp`;
  const maxSide = MAX_SIDE[folder];

  try {
    await sharp(file.buffer)
      .rotate()
      .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(path.join(dir, name));
  } catch {
    throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'فایل انتخاب‌شده یک عکس معتبر نیست.');
  }

  return `${UPLOAD_URL_PREFIX}/${folder}/${name}`;
}

export async function deleteFile(url: string | null | undefined): Promise<void> {
  if (!url || !url.startsWith(`${UPLOAD_URL_PREFIX}/`)) return;

  const target = path.resolve(UPLOAD_ROOT, url.slice(UPLOAD_URL_PREFIX.length + 1));
  if (!target.startsWith(UPLOAD_ROOT + path.sep)) return;

  await fs.rm(target, { force: true });
}

