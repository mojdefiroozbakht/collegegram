import 'dotenv/config';
import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from 'vitest';
import request from 'supertest';
import { like } from 'drizzle-orm';
import app from '../../app.js';
import { db } from '../../db/index.js';
import { users } from '../../db/schema.js';
import { sendEmail } from '../../services/emailService.js';

vi.mock('../../services/emailService.js', () => ({
  sendEmail: vi.fn(),
}));

const EMAIL_PREFIX = 'otp-test-';
let counter = 0;

async function createUser(status: 'ACTIVE' | 'PENDING' = 'ACTIVE') {
  counter += 1;
  const email = `${EMAIL_PREFIX}${Date.now()}-${counter}@example.com`;
  const [user] = await db
    .insert(users)
    .values({ email, username: `otp_test_${Date.now()}_${counter}`, passwordHash: 'x', status })
    .returning();
  return user!;
}

function lastSentCode(): string {
  const call = vi.mocked(sendEmail).mock.calls.at(-1);
  const code = call?.[0].text.match(/\d{6}/)?.[0];
  if (!code) throw new Error('no code was sent');
  return code;
}

function moveTimeForward(ms: number) {
  vi.setSystemTime(new Date(Date.now() + ms));
}

const requestCode = (email: string) => request(app).post('/api/auth/otp/request').send({ email });

const verifyCode = (email: string, code: string) =>
  request(app).post('/api/auth/otp/verify').send({ email, code });

beforeEach(() => {
  vi.mocked(sendEmail).mockReset();
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await db.delete(users).where(like(users.email, `${EMAIL_PREFIX}%`));
  await db.$client.end();
});

describe('POST /api/auth/otp/request', () => {
  it('sends a 6-digit code to an active user', async () => {
    const user = await createUser();

    const res = await requestCode(user.email);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ expiresInSeconds: 300, resendAfterSeconds: 60 });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendEmail).mock.calls[0]?.[0].to).toBe(user.email);
    expect(lastSentCode()).toMatch(/^\d{6}$/);
  });

  it('accepts the email with spaces and capital letters', async () => {
    const user = await createUser();

    const res = await requestCode(`  ${user.email.toUpperCase()}  `);

    expect(res.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('returns 200 for an unknown email without sending anything', async () => {
    const res = await requestCode('otp-test-nobody@example.com');

    expect(res.status).toBe(200);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('does not send a code to a user whose email is not verified', async () => {
    const user = await createUser('PENDING');

    const res = await requestCode(user.email);

    expect(res.status).toBe(200);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('does not send a second code within 60 seconds', async () => {
    const user = await createUser();

    await requestCode(user.email);
    const res = await requestCode(user.email);

    expect(res.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('sends a new code after 60 seconds', async () => {
    const user = await createUser();

    await requestCode(user.email);
    moveTimeForward(61 * 1000);
    await requestCode(user.email);

    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it('returns 400 for an invalid email', async () => {
    const res = await requestCode('not-an-email');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/auth/otp/verify', () => {
  it('logs the user in with the right code', async () => {
    const user = await createUser();
    await requestCode(user.email);

    const res = await verifyCode(user.email, lastSentCode());

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toEqual({
      id: user.id,
      email: user.email,
      username: user.username,
      status: 'ACTIVE',
      displayName: null,
      avatarUrl: null,
      bio: null,
      website: null,
      isPrivate: false,
    });
  });

  it('returns a token that works on GET /me', async () => {
    const user = await createUser();
    await requestCode(user.email);
    const { body } = await verifyCode(user.email, lastSentCode());

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);

    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(user.id);
  });

  it('rejects a wrong code', async () => {
    const user = await createUser();
    await requestCode(user.email);
    const wrong = lastSentCode() === '000000' ? '111111' : '000000';

    const res = await verifyCode(user.email, wrong);

    expect(res.status).toBe(400);
  });

  it('does not accept the same code twice', async () => {
    const user = await createUser();
    await requestCode(user.email);
    const code = lastSentCode();

    await verifyCode(user.email, code);
    const res = await verifyCode(user.email, code);

    expect(res.status).toBe(400);
  });

  it('accepts a code only once even when two requests arrive together', async () => {
    const user = await createUser();
    await requestCode(user.email);
    const code = lastSentCode();

    const results = await Promise.all([verifyCode(user.email, code), verifyCode(user.email, code)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  it('rejects an expired code', async () => {
    const user = await createUser();
    await requestCode(user.email);
    const code = lastSentCode();

    moveTimeForward(5 * 60 * 1000 + 1000);
    const res = await verifyCode(user.email, code);
    
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('OTP_EXPIRED');
    expect(res.body.error.message).toBe('کد منقضی شده؛ کد جدید بگیرید.');
  });

  it('blocks the code after 5 wrong attempts', async () => {
    const user = await createUser();
    await requestCode(user.email);
    const code = lastSentCode();
    const wrong = code === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i++) {
      await verifyCode(user.email, wrong);
    }
    const res = await verifyCode(user.email, code);

    expect(res.status).toBe(429);
  });

  it('only accepts the newest code', async () => {
    const user = await createUser();
    await requestCode(user.email);
    const oldCode = lastSentCode();
    moveTimeForward(61 * 1000);
    await requestCode(user.email);
    const newCode = lastSentCode();

    if (oldCode !== newCode) {
      expect((await verifyCode(user.email, oldCode)).status).toBe(400);
    }
    expect((await verifyCode(user.email, newCode)).status).toBe(200);
  });

  it('returns 400 for an unknown email', async () => {
    const res = await verifyCode('otp-test-nobody@example.com', '123456');

    expect(res.status).toBe(400);
  });

  it('returns 400 when the code is not 6 digits', async () => {
    const user = await createUser();

    const res = await verifyCode(user.email, '12ab');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
