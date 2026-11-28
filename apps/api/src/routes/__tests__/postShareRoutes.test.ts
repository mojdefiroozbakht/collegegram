import 'dotenv/config';
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { and, eq, like } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import app from '../../app.js';
import { db } from '../../db/index.js';
import { blocks, closeFriends, conversations, messages, posts, users } from '../../db/schema.js';
import { createToken } from '../../services/tokenService.js';

const EMAIL_PREFIX = 'share-post-test-';
let counter = 0;

type TestUser = { id: number; username: string; tokenVersion: number };

async function createUser(opts: { isPrivate?: boolean } = {}): Promise<TestUser> {
  counter += 1;
  const stamp = `${Date.now().toString(36)}${counter}`;
  const [user] = await db
    .insert(users)
    .values({
      email: `${EMAIL_PREFIX}${stamp}@example.com`,
      username: `spt_${stamp}`,
      passwordHash: 'x',
      status: 'ACTIVE',
      isPrivate: opts.isPrivate ?? false,
    })
    .returning();

  const created = user!;
  return { id: created.id, username: created.username, tokenVersion: created.tokenVersion };
}

function tokenFor(user: TestUser) {
  return createToken(String(user.id), user.tokenVersion);
}

async function createPostFor(userId: number, opts: { closeFriendsOnly?: boolean } = {}) {
  const [post] = await db
    .insert(posts)
    .values({
      publicId: nanoid(21),
      userId,
      caption: 'shared post',
      closeFriendsOnly: opts.closeFriendsOnly ?? false,
    })
    .returning();

  return post!;
}

async function findConversation(a: number, b: number) {
  const [conv] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.userLowId, Math.min(a, b)),
        eq(conversations.userHighId, Math.max(a, b)),
      ),
    );

  return conv;
}

afterAll(async () => {
  await db.delete(users).where(like(users.email, `${EMAIL_PREFIX}%`));
  await db.$client.end();
});
describe('POST /api/posts/:postId/share', () => {
  it('creates a POST message in a new conversation', async () => {
    const sharer = await createUser();
    const recipient = await createUser();
    const post = await createPostFor(sharer.id);

    const res = await request(app)
      .post(`/api/posts/${post.id}/share`)
      .set('Authorization', `Bearer ${tokenFor(sharer)}`)
      .send({ username: recipient.username });

    expect(res.status).toBe(201);
    expect(res.body.message.type).toBe('POST');
    expect(res.body.message.mine).toBe(true);
    expect(res.body.message.post).toMatchObject({ available: true, id: post.id });

    const conv = await findConversation(sharer.id, recipient.id);
    expect(conv).toBeDefined();

    const rows = await db
      .select()
      .from(messages)
      .where(and(eq(messages.conversationId, conv!.id), eq(messages.postId, post.id)));

    expect(rows).toHaveLength(1);
    expect(rows[0]!.type).toBe('POST');
    expect(rows[0]!.senderId).toBe(sharer.id);
  });

  it('reuses the existing conversation for a second share', async () => {
    const sharer = await createUser();
    const recipient = await createUser();
    const first = await createPostFor(sharer.id);
    const second = await createPostFor(sharer.id);
    const token = tokenFor(sharer);

    const r1 = await request(app)
      .post(`/api/posts/${first.id}/share`)
      .set('Authorization', `Bearer ${token}`)
      .send({ username: recipient.username });
    const r2 = await request(app)
      .post(`/api/posts/${second.id}/share`)
      .set('Authorization', `Bearer ${token}`)
      .send({ username: recipient.username });

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);

    const conv = await findConversation(sharer.id, recipient.id);
    expect(conv).toBeDefined();

    const rows = await db.select().from(messages).where(eq(messages.conversationId, conv!.id));
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.type === 'POST')).toBe(true);
    expect(rows.map((row) => row.postId).sort()).toEqual([first.id, second.id].sort());
  });

  it('returns 404 for an unknown recipient', async () => {
    const sharer = await createUser();
    const post = await createPostFor(sharer.id);

    const res = await request(app)
      .post(`/api/posts/${post.id}/share`)
      .set('Authorization', `Bearer ${tokenFor(sharer)}`)
      .send({ username: `missing_${Date.now()}` });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });
});
describe('POST /api/posts/:postId/share — restrictions', () => {
  it('returns 404 for an unknown post', async () => {
    const sharer = await createUser();
    const recipient = await createUser();

    const res = await request(app)
      .post('/api/posts/999999999/share')
      .set('Authorization', `Bearer ${tokenFor(sharer)}`)
      .send({ username: recipient.username });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('POST_NOT_FOUND');
  });

  it('rejects sharing a post with yourself', async () => {
    const sharer = await createUser();
    const post = await createPostFor(sharer.id);

    const res = await request(app)
      .post(`/api/posts/${post.id}/share`)
      .set('Authorization', `Bearer ${tokenFor(sharer)}`)
      .send({ username: sharer.username });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CANNOT_MESSAGE_SELF');
  });

  it('rejects an ineligible (blocked) recipient', async () => {
    const sharer = await createUser();
    const recipient = await createUser();
    const post = await createPostFor(sharer.id);

    await db.insert(blocks).values({ blockerId: recipient.id, blockedId: sharer.id });

    const res = await request(app)
      .post(`/api/posts/${post.id}/share`)
      .set('Authorization', `Bearer ${tokenFor(sharer)}`)
      .send({ username: recipient.username });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('requires authentication', async () => {
    const sharer = await createUser();
    const recipient = await createUser();
    const post = await createPostFor(sharer.id);

    const res = await request(app)
      .post(`/api/posts/${post.id}/share`)
      .send({ username: recipient.username });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('validates the request body', async () => {
    const sharer = await createUser();
    const post = await createPostFor(sharer.id);

    const res = await request(app)
      .post(`/api/posts/${post.id}/share`)
      .set('Authorization', `Bearer ${tokenFor(sharer)}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.username).toBeDefined();
  });
});
describe('publicId exposure', () => {
  it('includes publicId in numeric/public post detail and in the feed', async () => {
    const author = await createUser();
    const post = await createPostFor(author.id);
    const token = tokenFor(author);

    const detail = await request(app)
      .get(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(detail.status).toBe(200);
    expect(detail.body.post.id).toBe(post.id);
    expect(detail.body.post.publicId).toBe(post.publicId);

    const publicDetail = await request(app)
      .get(`/api/posts/public/${post.publicId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.post.id).toBe(post.id);
    expect(publicDetail.body.post.publicId).toBe(post.publicId);

    const feed = await request(app).get('/api/feed').set('Authorization', `Bearer ${token}`);

    expect(feed.status).toBe(200);
    const feedPost = (feed.body.posts as Array<{ id: number; publicId: string }>).find(
      (item) => item.id === post.id,
    );
    expect(feedPost?.publicId).toBe(post.publicId);
  });
});

describe('recipient-side visibility', () => {
  it('hides the shared post from the recipient after they lose access', async () => {
    const sharer = await createUser();
    const recipient = await createUser();
    const post = await createPostFor(sharer.id, { closeFriendsOnly: true });

    // The recipient is a close friend at share time, so the share is allowed.
    await db.insert(closeFriends).values({ userId: sharer.id, friendId: recipient.id });

    const shareRes = await request(app)
      .post(`/api/posts/${post.id}/share`)
      .set('Authorization', `Bearer ${tokenFor(sharer)}`)
      .send({ username: recipient.username });

    expect(shareRes.status).toBe(201);
    // The post owner still sees what they shared.
    expect(shareRes.body.message.post).toMatchObject({ available: true, id: post.id });

    const conv = await findConversation(sharer.id, recipient.id);
    expect(conv).toBeDefined();

    // Access is revoked after the message already exists.
    await db
      .delete(closeFriends)
      .where(and(eq(closeFriends.userId, sharer.id), eq(closeFriends.friendId, recipient.id)));

    const thread = await request(app)
      .get(`/api/chat/conversations/${conv!.id}/messages`)
      .set('Authorization', `Bearer ${tokenFor(recipient)}`);

    expect(thread.status).toBe(200);
    const shared = (thread.body.messages as Array<{ type: string; post: unknown }>).find(
      (message) => message.type === 'POST',
    );

    expect(shared).toBeDefined();
    expect(shared!.post).toEqual({ available: false });
  });
});



