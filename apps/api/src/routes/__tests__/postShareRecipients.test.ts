import 'dotenv/config';
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { and, eq, like } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import app from '../../app.js';
import { db } from '../../db/index.js';
import {
  blocks,
  closeFriends,
  conversations,
  follows,
  messages,
  posts,
  users,
} from '../../db/schema.js';
import { createToken } from '../../services/tokenService.js';

const EMAIL_PREFIX = 'share-recipients-test-';
let counter = 0;

type TestUser = { id: number; username: string; tokenVersion: number };

async function createUser(opts: { isPrivate?: boolean } = {}): Promise<TestUser> {
  counter += 1;
  const stamp = `${Date.now().toString(36)}${counter}`;
  const [user] = await db
    .insert(users)
    .values({
      email: `${EMAIL_PREFIX}${stamp}@example.com`,
      username: `srt_${stamp}`,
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

async function makeContact(viewerId: number, targetId: number) {
  await db
    .insert(follows)
    .values({ followerId: viewerId, followingId: targetId, status: 'ACCEPTED' });
}

async function makeConversation(a: number, b: number) {
  const [conversation] = await db
    .insert(conversations)
    .values({ userLowId: Math.min(a, b), userHighId: Math.max(a, b) })
    .returning();

  return conversation!;
}

async function makeConversationWithMessage(a: number, b: number, senderId = a) {
  const conversation = await makeConversation(a, b);
  await db
    .insert(messages)
    .values({ conversationId: conversation.id, senderId, type: 'TEXT', body: 'hello' });

  return conversation;
}

async function addCloseFriend(ownerId: number, friendId: number) {
  await db.insert(closeFriends).values({ userId: ownerId, friendId });
}

async function removeCloseFriend(ownerId: number, friendId: number) {
  await db
    .delete(closeFriends)
    .where(and(eq(closeFriends.userId, ownerId), eq(closeFriends.friendId, friendId)));
}

async function messagesForPost(postId: number) {
  return db.select().from(messages).where(eq(messages.postId, postId));
}

function getRecipients(postId: number, token: string, query = '?limit=4') {
  return request(app)
    .get(`/api/posts/${postId}/share-recipients${query}`)
    .set('Authorization', `Bearer ${token}`);
}

afterAll(async () => {
  await db.delete(users).where(like(users.email, `${EMAIL_PREFIX}%`));
  await db.$client.end();
});
describe('GET /api/posts/:postId/share-recipients', () => {
  it('returns users followed by the authenticated user', async () => {
    const viewer = await createUser();
    const followed = await createUser();
    const post = await createPostFor(viewer.id);
    await makeContact(viewer.id, followed.id);

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect((res.body.users as Array<{ id: number }>).map((user) => user.id)).toEqual([followed.id]);
  });

  it('does not return users who are not followed and have no conversation', async () => {
    const viewer = await createUser();
    const stranger = await createUser();
    const post = await createPostFor(viewer.id);

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect(res.body.users).toEqual([]);
    expect((res.body.users as Array<{ id: number }>).map((user) => user.id)).not.toContain(
      stranger.id,
    );
  });

  it('returns peers from existing conversations', async () => {
    const viewer = await createUser();
    const peer = await createUser();
    const post = await createPostFor(viewer.id);
    await makeConversationWithMessage(viewer.id, peer.id);

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect((res.body.users as Array<{ id: number }>).map((user) => user.id)).toContain(peer.id);
  });

  it('does not suggest a conversation without messages', async () => {
    const viewer = await createUser();
    const peer = await createUser();
    const post = await createPostFor(viewer.id);
    await makeConversation(viewer.id, peer.id);

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect(res.body.users).toEqual([]);
  });

  it('does not duplicate a chat peer with multiple messages', async () => {
    const viewer = await createUser();
    const peer = await createUser();
    const post = await createPostFor(viewer.id);
    const conversation = await makeConversationWithMessage(viewer.id, peer.id);
    await db
      .insert(messages)
      .values({ conversationId: conversation.id, senderId: peer.id, type: 'TEXT', body: 'again' });

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    const ids = (res.body.users as Array<{ id: number }>).map((user) => user.id);
    expect(ids.filter((id) => id === peer.id)).toHaveLength(1);
  });

  it('returns a user present in both following and chats only once', async () => {
    const viewer = await createUser();
    const target = await createUser();
    const post = await createPostFor(viewer.id);
    await makeContact(viewer.id, target.id);
    await makeConversationWithMessage(viewer.id, target.id);

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    const ids = (res.body.users as Array<{ id: number }>).map((user) => user.id);
    expect(ids.filter((id) => id === target.id)).toHaveLength(1);
  });

  it('returns users from both sources together', async () => {
    const viewer = await createUser();
    const followed = await createUser();
    const peer = await createUser();
    const post = await createPostFor(viewer.id);
    await makeContact(viewer.id, followed.id);
    await makeConversationWithMessage(viewer.id, peer.id);

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    const ids = (res.body.users as Array<{ id: number }>).map((user) => user.id);
    expect(ids).toContain(followed.id);
    expect(ids).toContain(peer.id);
  });

  it('orders following users before chat-only peers', async () => {
    const viewer = await createUser();
    const followed = await createUser();
    const peer = await createUser();
    const post = await createPostFor(viewer.id);
    await makeConversationWithMessage(viewer.id, peer.id);
    await makeContact(viewer.id, followed.id);

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect((res.body.users as Array<{ id: number }>).map((user) => user.id)).toEqual([
      followed.id,
      peer.id,
    ]);
  });

  it('excludes a following user blocked by the viewer', async () => {
    const viewer = await createUser();
    const followed = await createUser();
    const post = await createPostFor(viewer.id);
    await makeContact(viewer.id, followed.id);
    await db.insert(blocks).values({ blockerId: viewer.id, blockedId: followed.id });

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect((res.body.users as Array<{ id: number }>).map((user) => user.id)).not.toContain(
      followed.id,
    );
  });

  it('excludes a chat peer who blocked the viewer', async () => {
    const viewer = await createUser();
    const peer = await createUser();
    const post = await createPostFor(viewer.id);
    await makeConversationWithMessage(viewer.id, peer.id);
    await db.insert(blocks).values({ blockerId: peer.id, blockedId: viewer.id });

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect((res.body.users as Array<{ id: number }>).map((user) => user.id)).not.toContain(peer.id);
  });

  it('excludes blocked users from both sources regardless of direction', async () => {
    const viewer = await createUser();
    const followingBlocked = await createUser();
    const chatBlocked = await createUser();
    const post = await createPostFor(viewer.id);
    await makeContact(viewer.id, followingBlocked.id);
    await makeConversationWithMessage(viewer.id, chatBlocked.id);
    await db.insert(blocks).values({ blockerId: viewer.id, blockedId: followingBlocked.id });
    await db.insert(blocks).values({ blockerId: chatBlocked.id, blockedId: viewer.id });

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    expect(res.body.users).toEqual([]);
  });

  it('suggests followed users even when they cannot view the post', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const followed = await createUser();
    const post = await createPostFor(owner.id, { closeFriendsOnly: true });
    await makeContact(requester.id, followed.id);

    // The requester cannot view the owner's close-friends post; suggestions are post-independent.
    const res = await getRecipients(post.id, tokenFor(requester));

    expect(res.status).toBe(200);
    expect((res.body.users as Array<{ id: number }>).map((user) => user.id)).toEqual([followed.id]);
  });

  it('keeps general chat contacts unchanged', async () => {
    const viewer = await createUser();
    const contact = await createUser();
    await makeContact(viewer.id, contact.id);

    const contactsRes = await request(app)
      .get('/api/chat/contacts')
      .set('Authorization', `Bearer ${tokenFor(viewer)}`);

    expect(contactsRes.status).toBe(200);
    expect(
      (contactsRes.body.users as Array<{ id: number }>).map((user) => user.id),
    ).toContain(contact.id);
  });

  it('returns at most four suggestions', async () => {
    const owner = await createUser();
    const post = await createPostFor(owner.id);

    const contacts: TestUser[] = [];
    for (let i = 0; i < 6; i += 1) {
      const contact = await createUser();
      await makeContact(owner.id, contact.id);
      contacts.push(contact);
    }

    const res = await getRecipients(post.id, tokenFor(owner), '?limit=4');

    expect(res.status).toBe(200);
    const ids = (res.body.users as Array<{ id: number }>).map((user) => user.id);
    expect(ids).toHaveLength(4);

    const contactIds = new Set(contacts.map((contact) => contact.id));
    for (const id of ids) expect(contactIds.has(id)).toBe(true);
  });

  it('returns only the available recipients when fewer than four exist', async () => {
    const viewer = await createUser();
    const post = await createPostFor(viewer.id);

    const first = await createUser();
    const second = await createUser();
    await makeContact(viewer.id, first.id);
    await makeContact(viewer.id, second.id);

    const res = await getRecipients(post.id, tokenFor(viewer));

    expect(res.status).toBe(200);
    const ids = (res.body.users as Array<{ id: number }>).map((user) => user.id);
    expect([...ids].sort()).toEqual([first.id, second.id].sort());
  });

  it('rejects a limit above four', async () => {
    const viewer = await createUser();
    const post = await createPostFor(viewer.id);

    const res = await getRecipients(post.id, tokenFor(viewer), '?limit=5');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires authentication', async () => {
    const viewer = await createUser();
    const post = await createPostFor(viewer.id);

    const res = await request(app).get(`/api/posts/${post.id}/share-recipients`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects an invalid post id', async () => {
    const viewer = await createUser();

    const res = await request(app)
      .get('/api/posts/abc/share-recipients')
      .set('Authorization', `Bearer ${tokenFor(viewer)}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
describe('POST /api/posts/:postId/share revalidation', () => {
  it('rejects sending when the recipient loses access after suggestions', async () => {
    const owner = await createUser();
    const recipient = await createUser();
    const post = await createPostFor(owner.id, { closeFriendsOnly: true });

    await makeContact(owner.id, recipient.id);
    await addCloseFriend(owner.id, recipient.id);

    const suggestions = await getRecipients(post.id, tokenFor(owner));
    expect(
      (suggestions.body.users as Array<{ id: number }>).map((user) => user.id),
    ).toContain(recipient.id);

    await removeCloseFriend(owner.id, recipient.id);

    const send = await request(app)
      .post(`/api/posts/${post.id}/share`)
      .set('Authorization', `Bearer ${tokenFor(owner)}`)
      .send({ username: recipient.username });

    expect(send.status).toBe(404);
    expect(send.body.error.code).toBe('USER_NOT_FOUND');
    expect(await messagesForPost(post.id)).toHaveLength(0);
  });

  it('rejects an ineligible recipient and creates no message', async () => {
    const owner = await createUser();
    const recipient = await createUser();
    const post = await createPostFor(owner.id, { closeFriendsOnly: true });

    // Chat-eligible contact, but not allowed to view this close-friends post.
    await makeContact(owner.id, recipient.id);

    const send = await request(app)
      .post(`/api/posts/${post.id}/share`)
      .set('Authorization', `Bearer ${tokenFor(owner)}`)
      .send({ username: recipient.username });

    expect(send.status).toBe(404);
    expect(send.body.error.code).toBe('USER_NOT_FOUND');
    expect(await messagesForPost(post.id)).toHaveLength(0);
  });
});


