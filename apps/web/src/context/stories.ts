import { createContext, useContext } from 'react';

export type StoriesContextValue = {
  composerOpen: boolean;
  openComposer: () => void;
  closeComposer: () => void;
  viewer: { usernames: string[]; startIndex: number } | null;
  openViewer: (usernames: string[], startIndex: number) => void;
  closeViewer: () => void;
  version: number;
  refreshTray: () => void;
};

export const StoriesContext = createContext<StoriesContextValue | null>(null);

export function useStories(): StoriesContextValue {
  const ctx = useContext(StoriesContext);
  if (!ctx) throw new Error('useStories must be used inside <StoriesProvider>');
  return ctx;
}