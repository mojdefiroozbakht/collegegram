import { AppError } from '../middleware/errors.js';
import { findById } from '../repositories/userRepository.js';
import { isBlockedBetween } from '../repositories/relationRepository.js';
import {
  clearEntries,
  deleteEntry,
  listRecents,
  listSuggestions,
  upsertEntry,
} from '../repositories/searchHistoryRepository.js';
import { normalizeSearchText } from './searchText.js';
import type { HistoryInput } from '../validators/searchHistory.js';

const MAX_TEXT_LENGTH = 50;

export type HistoryItem =
  | { id: number; kind: 'QUERY'; query: string }
  | { id: number; kind: 'TAG'; name: string };

export type SuggestedUser = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  following: 'NONE';
};

export async function getHistory(userId: number): Promise<{ items: HistoryItem[]; suggestions: SuggestedUser[] }> {
  const [recents, suggested] = await Promise.all([listRecents(userId), listSuggestions(userId)]);

  const items: HistoryItem[] = recents.map((row) =>
    row.kind === 'TAG'
      ? { id: row.id, kind: 'TAG', name: row.value }
      : { id: row.id, kind: 'QUERY', query: row.value },
  );

  return { items, suggestions: suggested.map((user) => ({ ...user, following: 'NONE' as const })) };
}

export async function addHistory(userId: number, entry: HistoryInput): Promise<void> {
  if (entry.kind === 'USER') {
    if (entry.userId === userId) return; 

    const target = await findById(entry.userId);
    if (!target || target.status !== 'ACTIVE' || (await isBlockedBetween(userId, target.id))) {
      throw new AppError(404, 'USER_NOT_FOUND', 'کاربر پیدا نشد.');
    }

    return upsertEntry(userId, {
      kind: 'USER',
      key: `u:${target.id}`,
      value: null,
      targetUserId: target.id,
    });
  }

  const value = normalizeSearchText(entry.kind === 'QUERY' ? entry.query : entry.name);
  if (!value || value.length > MAX_TEXT_LENGTH) return;

  return upsertEntry(userId, {
    kind: entry.kind,
    key: `${entry.kind === 'QUERY' ? 'q' : 't'}:${value}`,
    value,
    targetUserId: null,
  });
}

export function removeHistoryItem(userId: number, id: number): Promise<void> {
  return deleteEntry(userId, id);
}

export function clearHistory(userId: number): Promise<void> {
  return clearEntries(userId);
}
