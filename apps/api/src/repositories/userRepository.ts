import { eq, sql } from "drizzle-orm";
import { db, type DbOrTx } from "../db/index.js";
import { users, type NewUser, type User } from "../db/schema.js";

export type PublicUser = {
  id: number;
  email: string;
  username: string;
  status: User["status"];
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  website: string | null;
  isPrivate: boolean;
};

export function toPublicUser(u: User): PublicUser {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    status: u.status,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl,
    bio: u.bio,
    website: u.website,
    isPrivate: u.isPrivate,
  };
}

export async function findById(id: number): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user;
}

export async function findByEmail(email: string): Promise<User | undefined> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return user;
}

export async function findByUsername(
  username: string,
): Promise<User | undefined> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  return user;
}

export async function createUser(
  data: NewUser,
  exec: DbOrTx = db,
): Promise<User> {
  const [user] = await exec.insert(users).values(data).returning();
  if (!user) throw new Error("Failed to insert user");
  return user;
}

export async function updateUser(
  id: number,
  patch: Partial<NewUser>,
  exec: DbOrTx = db,
): Promise<User> {
  const [user] = await exec
    .update(users)
    .set(patch)
    .where(eq(users.id, id))
    .returning();
  if (!user) throw new Error("User not found");
  return user;
}

export async function bumpTokenVersion(
  id: number,
  exec: DbOrTx = db,
): Promise<void> {
  await exec
    .update(users)
    .set({ tokenVersion: sql`${users.tokenVersion} + 1` })
    .where(eq(users.id, id));
}
