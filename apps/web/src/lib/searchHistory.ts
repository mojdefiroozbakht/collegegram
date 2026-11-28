import { api } from './apiClient';
import type { SearchUser } from './explore';

export type HistoryItem =
  | { id: number; kind: 'QUERY'; query: string }
  | { id: number; kind: 'TAG'; name: string };

export type HistoryResponse = {
  items: HistoryItem[];
  suggestions: SearchUser[];
};

export type HistoryEntry =
  | { kind: 'QUERY'; query: string }
  | { kind: 'TAG'; name: string }
  | { kind: 'USER'; userId: number };

export function fetchHistory(signal?: AbortSignal) {
  return api<HistoryResponse>('/explore/history', { signal });
}

export function addHistory(entry: HistoryEntry) {
  return api<null>('/explore/history', { method: 'POST', body: entry });
}

export function removeHistoryItem(id: number) {
  return api<null>(`/explore/history/${id}`, { method: 'DELETE' });
}

export function clearHistory() {
  return api<null>('/explore/history', { method: 'DELETE' });
}
