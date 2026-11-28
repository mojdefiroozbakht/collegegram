
import { and, eq, inArray, notExists, sql } from 'drizzle-orm';
import { db, type DbOrTx } from '../db/index.js';
import { postTags, tags, type Tag } from '../db/schema.js';

function normalizeTagName(name: string): string {
  return name
    .normalize('NFC')
    .trim()
    .replace(/^#+/, '')
    .trim()
    .toLowerCase();
}

export async function ensureTagsExist(names: readonly string[],exec: DbOrTx = db): Promise<Tag[]> {
  const uniqueNames = [
    ...new Set(
      names
        .map(normalizeTagName)
        .filter((name) => name.length > 0),
    ),
  ];

  if (uniqueNames.length === 0) {
    return [];
  }

  await exec
    .insert(tags)
    .values([...uniqueNames].sort().map((name) => ({ name })))
    .onConflictDoNothing({ target: tags.name });

  const rows = await exec
    .select()
    .from(tags)
    .where(inArray(tags.name, uniqueNames));

  const tagsByName = new Map(
    rows.map((tag) => [tag.name, tag]),
  );

  return uniqueNames
    .map((name) => tagsByName.get(name))
    .filter((tag): tag is Tag => tag !== undefined);
}
export async function deleteUnusedTags(tagIds: readonly number[], exec: DbOrTx = db): Promise<void> {
  if (tagIds.length === 0) return;

  await exec.delete(tags).where(
    and(
      inArray(tags.id, [...tagIds]),
      notExists(exec.select({ one: sql`1` }).from(postTags).where(eq(postTags.tagId, tags.id))),
    ),
  );
}