import 'dotenv/config';
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { and, eq, like } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import app from '../../app.js';
import { db } from '../../db/index.js';
import { closeFriends, follows, messages, posts, users } from '../../db/schema.js';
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
  it('returns 404 when the requester cannot view the post', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const post = await createPostFor(owner.id, { closeFriendsOnly: true });

    const res = await getRecipients(post.id, tokenFor(requester));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('POST_NOT_FOUND');
  });

  it('excludes contacts who cannot view the post and includes those who can', async () => {
    const owner = await createUser();
    const withoutAccess = await createUser();
    const withAccess = await createUser();
    const post = await createPostFor(owner.id, { closeFriendsOnly: true });

    await makeContact(owner.id, withoutAccess.id);
    await makeContact(owner.id, withAccess.id);
    await addCloseFriend(owner.id, withAccess.id);

    const res = await getRecipients(post.id, tokenFor(owner));

    expect(res.status).toBe(200);
    const ids = (res.body.users as Array<{ id: number }>).map((user) => user.id);
    expect(ids).toContain(withAccess.id);
    expect(ids).not.toContain(withoutAccess.id);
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

  it('returns only the available recipients when fewer than four are eligible', async () => {
    const owner = await createUser();
    const post = await createPostFor(owner.id);

    const first = await createUser();
    const second = await createUser();
    await makeContact(owner.id, first.id);
    await makeContact(owner.id, second.id);

    const res = await getRecipients(post.id, tokenFor(owner));

    expect(res.status).toBe(200);
    const ids = (res.body.users as Array<{ id: number }>).map((user) => user.id);
    expect([...ids].sort()).toEqual([first.id, second.id].sort());
  });

  it('leaves general chat contacts unchanged (still lists the ineligible contact)', async () => {
    const owner = await createUser();
    const contact = await createUser();
    const post = await createPostFor(owner.id, { closeFriendsOnly: true });

    await makeContact(owner.id, contact.id);

    const contactsRes = await request(app)
      .get('/api/chat/contacts')
      .set('Authorization', `Bearer ${tokenFor(owner)}`);

    expect(contactsRes.status).toBe(200);
    expect(
      (contactsRes.body.users as Array<{ id: number }>).map((user) => user.id),
    ).toContain(contact.id);

    const recipientsRes = await getRecipients(post.id, tokenFor(owner));

    expect(recipientsRes.status).toBe(200);
    expect(
      (recipientsRes.body.users as Array<{ id: number }>).map((user) => user.id),
    ).not.toContain(contact.id);
  });

  it('rejects a limit above four', async () => {
    const owner = await createUser();
    const post = await createPostFor(owner.id);

    const res = await getRecipients(post.id, tokenFor(owner), '?limit=5');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('finds an eligible recipient that is beyond the first 30 candidates', async () => {
    const owner = await createUser();
    const post = await createPostFor(owner.id, { closeFriendsOnly: true });

    const contacts: TestUser[] = [];
    for (let i = 0; i < 35; i += 1) {
      const contact = await createUser();
      await makeContact(owner.id, contact.id);
      contacts.push(contact);
    }

    // The first-inserted contact is the oldest, so it sorts last (past the first 30).
    const oldest = contacts[0]!;
    await addCloseFriend(owner.id, oldest.id);

    const res = await getRecipients(post.id, tokenFor(owner));

    expect(res.status).toBe(200);
    const ids = (res.body.users as Array<{ id: number }>).map((user) => user.id);
    expect(ids).toEqual([oldest.id]);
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


