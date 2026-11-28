import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import type { Request, Response } from 'express';

const tooMany = (_req: Request, res: Response) => {
  res.status(429).json({
    error: { code: 'TOO_MANY_REQUESTS', message: 'درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.' },
  });
};

const skipInTests = () => process.env.NODE_ENV === 'test';

const ipAnd = (field: string) => (req: Request) =>
  `${ipKeyGenerator(req.ip ?? '')}:${String(req.body?.[field] ?? '').trim().toLowerCase()}`;

export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: ipAnd('email'),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: tooMany,
  skip: skipInTests,
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: ipAnd('identifier'),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: tooMany,
  skip: skipInTests,
});

export const feedLimiter = rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (_req, res) => `feed:${String(res.locals.userId)}`,
    handler: tooMany,
  });

// باید بعد از requireAuth بیاید تا res.locals.userId مقدار داشته باشد.
export const perUserLimiter = (name: string, limit: number, windowMs: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (_req, res) => `${name}:${String(res.locals.userId)}`,
    handler: tooMany,
    skip: skipInTests,
  });