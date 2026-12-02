import 'dotenv/config';
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { like } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import app from '../../app.js';
import { db } from '../../db/index.js';
import { blocks, closeFriends, follows, posts, users } from '../../db/schema.js';
import { createToken } from '../../services/tokenService.js';

const EMAIL_PREFIX = 'public-post-test-';
let counter = 0;

type TestUser = { id: number; username: string; tokenVersion: number };

async function createUser(opts: { isPrivate?: boolean } = {}): Promise<TestUser> {
  counter += 1;
  const stamp = `${Date.now().toString(36)}${counter}`;
  const [user] = await db
    .insert(users)
    .values({
      email: `${EMAIL_PREFIX}${stamp}@example.com`,
      username: `ppt_${stamp}`,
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
      caption: 'public link post',
      closeFriendsOnly: opts.closeFriendsOnly ?? false,
    })
    .returning();

  return post!;
}

async function acceptFollow(followerId: number, followingId: number) {
  await db
    .insert(follows)
    .values({ followerId, followingId, status: 'ACCEPTED' });
}

async function addCloseFriend(ownerId: number, friendId: number) {
  await db.insert(closeFriends).values({ userId: ownerId, friendId });
}

async function addBlock(blockerId: number, blockedId: number) {
  await db.insert(blocks).values({ blockerId, blockedId });
}

function getPublicPost(publicId: string, token?: string) {
  const req = request(app).get(`/api/posts/public/${publicId}`);
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
}

afterAll(async () => {
  await db.delete(users).where(like(users.email, `${EMAIL_PREFIX}%`));
  await db.$client.end();
});

describe('GET /api/posts/public/:publicId', () => {
  it('returns the post to its owner using the public identifier', async () => {
    const owner = await createUser();
    const post = await createPostFor(owner.id);

    const res = await getPublicPost(post.publicId, tokenFor(owner));

    expect(res.status).toBe(200);
    expect(res.body.post.publicId).toBe(post.publicId);
    expect(res.body.post.id).toBe(post.id);
    expect(res.body.post.isMine).toBe(true);
  });

  it('returns a public-account post to another authenticated user', async () => {
    const owner = await createUser();
    const viewer = await createUser();
    const post = await createPostFor(owner.id);

    const res = await getPublicPost(post.publicId, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect(res.body.post.id).toBe(post.id);
  });

  it('returns a private-account post to an accepted follower', async () => {
    const owner = await createUser({ isPrivate: true });
    const viewer = await createUser();
    await acceptFollow(viewer.id, owner.id);
    const post = await createPostFor(owner.id);

    const res = await getPublicPost(post.publicId, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect(res.body.post.id).toBe(post.id);
  });

  it('denies a private-account post to a non-follower', async () => {
    const owner = await createUser({ isPrivate: true });
    const stranger = await createUser();
    const post = await createPostFor(owner.id);

    const res = await getPublicPost(post.publicId, tokenFor(stranger));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PRIVATE_ACCOUNT');
    expect(res.body.post).toBeUndefined();
  });

  it('returns a close-friends post to a close friend', async () => {
    const owner = await createUser();
    const friend = await createUser();
    await addCloseFriend(owner.id, friend.id);
    const post = await createPostFor(owner.id, { closeFriendsOnly: true });

    const res = await getPublicPost(post.publicId, tokenFor(friend));

    expect(res.status).toBe(200);
    expect(res.body.post.id).toBe(post.id);
  });

  it('hides a close-friends post from users outside the close-friends list', async () => {
    const owner = await createUser();
    const other = await createUser();
    const post = await createPostFor(owner.id, { closeFriendsOnly: true });

    const res = await getPublicPost(post.publicId, tokenFor(other));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('POST_NOT_FOUND');
    expect(res.body.post).toBeUndefined();
  });

  it('hides the post when the viewer has blocked the owner', async () => {
    const owner = await createUser();
    const viewer = await createUser();
    const post = await createPostFor(owner.id);
    await addBlock(viewer.id, owner.id);

    const res = await getPublicPost(post.publicId, tokenFor(viewer));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('POST_NOT_FOUND');
  });

  it('hides the post when the owner has blocked the viewer', async () => {
    const owner = await createUser();
    const viewer = await createUser();
    const post = await createPostFor(owner.id);
    await addBlock(owner.id, viewer.id);

    const res = await getPublicPost(post.publicId, tokenFor(viewer));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('POST_NOT_FOUND');
  });

  it('returns 404 for a publicId that does not exist', async () => {
    const viewer = await createUser();

    const res = await getPublicPost(nanoid(21), tokenFor(viewer));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('POST_NOT_FOUND');
  });

  it('rejects an invalid publicId', async () => {
    const viewer = await createUser();

    const res = await getPublicPost('too-short', tokenFor(viewer));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires authentication', async () => {
    const owner = await createUser();
    const post = await createPostFor(owner.id);

    const res = await getPublicPost(post.publicId);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});
