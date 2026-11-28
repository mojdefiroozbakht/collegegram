import { useCallback, useEffect, useState } from 'react';
import {
  addHistory,
  clearHistory,
  fetchHistory,
  removeHistoryItem,
  type HistoryEntry,
  type HistoryResponse,
} from '../lib/searchHistory';

const EMPTY: HistoryResponse = { items: [], suggestions: [] };

export function useSearchHistory() {
  const [data, setData] = useState<HistoryResponse>(EMPTY);

  const reload = useCallback(async (signal?: AbortSignal) => {
    try {
      const next = await fetchHistory(signal);
      if (!signal?.aborted) setData(next);
    } catch {
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void reload(controller.signal);
    return () => controller.abort();
  }, [reload]);

  const record = useCallback(
    (entry: HistoryEntry) => {
      addHistory(entry).then(
        () => void reload(),
        () => undefined,
      );
    },
    [reload],
  );

  const remove = useCallback(
    (id: number) => {
      setData((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }));
      removeHistoryItem(id).catch(() => void reload());
    },
    [reload],
  );

  const clear = useCallback(() => {
    setData(EMPTY);
    clearHistory().catch(() => void reload());
  }, [reload]);

  return { items: data.items, suggestions: data.suggestions, record, remove, clear };
}
