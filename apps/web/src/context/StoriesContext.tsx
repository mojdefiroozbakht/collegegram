import { useCallback, useMemo, useState, type ReactNode } from 'react';
import StoryComposer from '../components/story/StoryComposer';
import StoryViewer from '../components/story/StoryViewer';
import { StoriesContext } from './stories';

export function StoriesProvider({ children }: { children: ReactNode }) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewer, setViewer] = useState<{ usernames: string[]; startIndex: number } | null>(null);
  const [version, setVersion] = useState(0);

  const openComposer = useCallback(() => setComposerOpen(true), []);
  const closeComposer = useCallback(() => setComposerOpen(false), []);
  const openViewer = useCallback((usernames: string[], startIndex: number) => setViewer({ usernames, startIndex }), []);
  const closeViewer = useCallback(() => {
    setViewer(null);
    setVersion((v) => v + 1);
  }, []);
  const refreshTray = useCallback(() => setVersion((v) => v + 1), []);

  const value = useMemo(
    () => ({ composerOpen, openComposer, closeComposer, viewer, openViewer, closeViewer, version, refreshTray }),
    [composerOpen, openComposer, closeComposer, viewer, openViewer, closeViewer, version, refreshTray],
  );

  return (
    <StoriesContext.Provider value={value}>
      {children}
      <StoryComposer />
      <StoryViewer />
    </StoriesContext.Provider>
  );
}