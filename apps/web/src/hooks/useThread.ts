import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchConversation,
  fetchMessages,
  markConversationRead,
  sendImageMessage,
  sendTextMessage,
  type ChatUser,
  type ConversationDetail,
  type LastMessage,
  type MessageDto,
} from '../lib/chat';
import { messageFor } from '../lib/errorMessages';
import { useToast } from '../components/ui/Toast';

const PAGE_SIZE = 30;
const POLL_MS = 4_000;

export function useThread(
  conversationId: number | null,
  onConversationOpened?: (conversationId: number) => void,
  onMessageSent?: (conversationId: number, peer: ChatUser, lastMessage: LastMessage) => void,
) {
  const { showToast } = useToast();
  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<MessageDto[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [peerReadUpToId, setPeerReadUpToId] = useState(0);
  const [round, setRound] = useState(0);

  const sendingRef = useRef(false);
  const loadingOlderRef = useRef(false);
  const aliveRef = useRef(true);
  const tempIdRef = useRef(-1);
  const latestServerIdRef = useRef(0);
  const oldestServerIdRef = useRef<number | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (conversationId === null) {
      setStatus('idle');
      setConversation(null);
      setMessages([]);
      setHasMoreOlder(false);
      setPeerReadUpToId(0);
      latestServerIdRef.current = 0;
      oldestServerIdRef.current = null;
      return;
    }

    let cancelled = false;
    setStatus('loading');
    setConversation(null);
    setMessages([]);
    setHasMoreOlder(false);
    latestServerIdRef.current = 0;
    oldestServerIdRef.current = null;

    Promise.all([
      fetchConversation(conversationId),
      fetchMessages(conversationId, { limit: PAGE_SIZE }),
    ]).then(
      ([conv, page]) => {
        if (cancelled) return;
        setConversation(conv);
        setMessages(page.messages);
        setHasMoreOlder(page.hasMore);
        setPeerReadUpToId(page.peerReadUpToId);
        const first = page.messages[0];
        const last = page.messages[page.messages.length - 1];
        oldestServerIdRef.current = first ? first.id : null;
        latestServerIdRef.current = last ? last.id : 0;
        setStatus('ready');
        onConversationOpened?.(conversationId);

        if (last) {
          void markConversationRead(conversationId, last.id).catch(() => undefined);
        }
      },
      () => {
        if (!cancelled) setStatus('error');
      },
    );

    return () => {
      cancelled = true;
    };
  }, [conversationId, round, onConversationOpened]);

  const loadOlder = useCallback(async (): Promise<boolean> => {
    const oldest = oldestServerIdRef.current;
    if (
      conversationId === null ||
      loadingOlderRef.current ||
      !hasMoreOlder ||
      oldest === null
    ) {
      return false;
    }

    loadingOlderRef.current = true;
    setLoadingOlder(true);
    try {
      const page = await fetchMessages(conversationId, { limit: PAGE_SIZE, before: oldest });
      if (!aliveRef.current) return false;
      const first = page.messages[0];
      if (first) oldestServerIdRef.current = first.id;
      setHasMoreOlder(page.hasMore);
      setMessages((current) => {
        const seen = new Set(current.map((m) => m.id));
        const older = page.messages.filter((m) => !seen.has(m.id));
        return [...older, ...current];
      });
      return page.messages.length > 0;
    } catch {
      return false;
    } finally {
      loadingOlderRef.current = false;
      if (aliveRef.current) setLoadingOlder(false);
    }
  }, [conversationId, hasMoreOlder]);

  const pollNew = useCallback(async () => {
    if (conversationId === null || status !== 'ready') return;
    try {
      const page = await fetchMessages(conversationId, {
        limit: 50,
        after: latestServerIdRef.current,
      });
      if (!aliveRef.current) return;
      setPeerReadUpToId((prev) => Math.max(prev, page.peerReadUpToId));

      if (page.messages.length > 0) {
        const newest = page.messages[page.messages.length - 1];
        if (newest) latestServerIdRef.current = Math.max(latestServerIdRef.current, newest.id);
        if (oldestServerIdRef.current === null && page.messages[0]) {
          oldestServerIdRef.current = page.messages[0].id;
        }

        setMessages((current) => {
          const seen = new Set(current.map((m) => m.id));
          const incoming = page.messages.filter((m) => !seen.has(m.id));
          return incoming.length > 0 ? [...current, ...incoming] : current;
        });

        const hasPeerMessage = page.messages.some((m) => !m.mine);
        if (hasPeerMessage && document.visibilityState === 'visible' && newest) {
          onConversationOpened?.(conversationId);
          void markConversationRead(conversationId, newest.id).catch(() => undefined);
        }
      }
    } catch {
      // خطای polling پس‌زمینه نادیده گرفته می‌شود
    }
  }, [conversationId, status, onConversationOpened]);

  useEffect(() => {
    if (conversationId === null || status !== 'ready') return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pollNew();
      }
    }, POLL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pollNew();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [conversationId, status, pollNew]);

  const sendText = useCallback(
    async (rawBody: string, replaceTempId?: number) => {
      const body = rawBody.trim();
      if (!body || conversationId === null || !conversation || sendingRef.current) return;

      sendingRef.current = true;
      const tempId = replaceTempId ?? tempIdRef.current--;
      const nowIso = new Date().toISOString();

      const optimistic: MessageDto = {
        id: tempId,
        type: 'TEXT',
        mine: true,
        body,
        imageUrl: null,
        post: null,
        story: null,
        replyTo: null,
        createdAt: nowIso,
        pending: true,
        retryPayload: { kind: 'text', body },
      };

      if (replaceTempId === undefined) {
        setMessages((current) => [...current, optimistic]);
      } else {
        setMessages((current) => current.map((m) => (m.id === tempId ? optimistic : m)));
      }

      try {
        const created = await sendTextMessage(conversationId, body);
        if (!aliveRef.current) return;
        latestServerIdRef.current = Math.max(latestServerIdRef.current, created.id);
        if (oldestServerIdRef.current === null) oldestServerIdRef.current = created.id;

        setMessages((current) => {
          const withoutDup = current.filter((m) => m.id !== created.id);
          return withoutDup.map((m) => (m.id === tempId ? created : m));
        });

        onMessageSent?.(conversationId, conversation.peer, {
          id: created.id,
          type: created.type,
          mine: true,
          text: created.body,
          createdAt: created.createdAt,
        });
      } catch (err) {
        if (!aliveRef.current) return;
        setMessages((current) =>
          current.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)),
        );
        showToast(messageFor(err));
      } finally {
        sendingRef.current = false;
      }
    },
    [conversationId, conversation, onMessageSent, showToast],
  );

  const sendImage = useCallback(
    async (file: File, replaceTempId?: number) => {
      if (conversationId === null || !conversation || sendingRef.current) return;

      sendingRef.current = true;
      const tempId = replaceTempId ?? tempIdRef.current--;
      const previewUrl = URL.createObjectURL(file);
      const nowIso = new Date().toISOString();

      const optimistic: MessageDto = {
        id: tempId,
        type: 'IMAGE',
        mine: true,
        body: null,
        imageUrl: previewUrl,
        post: null,
        story: null,
        replyTo: null,
        createdAt: nowIso,
        pending: true,
        retryPayload: { kind: 'image', file },
      };

      if (replaceTempId === undefined) {
        setMessages((current) => [...current, optimistic]);
      } else {
        setMessages((current) => current.map((m) => (m.id === tempId ? optimistic : m)));
      }

      try {
        const created = await sendImageMessage(conversationId, file);
        URL.revokeObjectURL(previewUrl);
        if (!aliveRef.current) return;
        latestServerIdRef.current = Math.max(latestServerIdRef.current, created.id);
        if (oldestServerIdRef.current === null) oldestServerIdRef.current = created.id;

        setMessages((current) => {
          const withoutDup = current.filter((m) => m.id !== created.id);
          return withoutDup.map((m) => (m.id === tempId ? created : m));
        });

        onMessageSent?.(conversationId, conversation.peer, {
          id: created.id,
          type: created.type,
          mine: true,
          text: null,
          createdAt: created.createdAt,
        });
      } catch (err) {
        URL.revokeObjectURL(previewUrl);
        if (!aliveRef.current) return;
        setMessages((current) =>
          current.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)),
        );
        showToast(messageFor(err));
      } finally {
        sendingRef.current = false;
      }
    },
    [conversationId, conversation, onMessageSent, showToast],
  );

  const retryMessage = useCallback(
    (msg: MessageDto) => {
      if (!msg.retryPayload) return;
      if (msg.retryPayload.kind === 'text') {
        void sendText(msg.retryPayload.body, msg.id);
      } else {
        void sendImage(msg.retryPayload.file, msg.id);
      }
    },
    [sendText, sendImage],
  );

  const retry = useCallback(() => setRound((n) => n + 1), []);

  return {
    conversation,
    messages,
    status,
    hasMoreOlder,
    loadingOlder,
    peerReadUpToId,
    loadOlder,
    sendText,
    sendImage,
    retryMessage,
    retry,
  };
}
