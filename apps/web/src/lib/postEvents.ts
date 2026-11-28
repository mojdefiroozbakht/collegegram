import { useEffect, useRef } from 'react';
import type { PostDetail } from './postDetail';


export type PostEvent = { type: 'updated'; post: PostDetail } | { type: 'deleted'; postId: number };

const bus = new EventTarget();
const EVENT_NAME = 'cg:post';

export function emitPostEvent(event: PostEvent): void {
  bus.dispatchEvent(new CustomEvent<PostEvent>(EVENT_NAME, { detail: event }));
}

export function usePostEvents(handler: (event: PostEvent) => void): void {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    const listener = (event: Event) => handlerRef.current((event as CustomEvent<PostEvent>).detail);
    bus.addEventListener(EVENT_NAME, listener);
    return () => bus.removeEventListener(EVENT_NAME, listener);
  }, []);
}
