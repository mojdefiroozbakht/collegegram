import { useEffect, useState } from 'react';
import { fetchContacts, type ChatUser } from '../lib/chat';

export function useContacts(open: boolean, query: string, limit = 20) {
  const [debounced, setDebounced] = useState(query.trim());
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setStatus('loading');

    fetchContacts({ q: debounced, limit }).then(
      (list) => {
        if (cancelled) return;
        setUsers(list);
        setStatus('ready');
      },
      () => {
        if (!cancelled) setStatus('error');
      },
    );

    return () => {
      cancelled = true;
    };
  }, [open, debounced, limit]);

  return { users, status };
}
