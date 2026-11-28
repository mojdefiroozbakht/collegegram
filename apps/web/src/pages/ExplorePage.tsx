import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Search } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import ExploreGrid from '../components/explore/ExploreGrid';
import ExploreSearchBar from '../components/explore/ExploreSearchBar';
import ExploreTabs, { parseExploreTab, type ExploreTab } from '../components/explore/ExploreTabs';
import SearchHistory from '../components/explore/SearchHistory';
import { ListSkeleton, PeopleList, TagList } from '../components/explore/SearchLists';
import FollowMenuDialog from '../components/social/FollowMenuDialog';
import { useFollowMenu } from "../hooks/useFollowMenu";
import { useFetched } from '../hooks/useFetched';
import { useFollowStatuses } from '../hooks/useFollowStatuses';
import { useSearchHistory } from '../hooks/useSearchHistory';
import { fetchExplorePosts, searchPeople, searchTags, type SearchUser } from '../lib/explore';
import type { HistoryItem } from '../lib/searchHistory';

const DEBOUNCE_MS = 300;
const SECTION_LIMIT_ALL = 5;
const SECTION_LIMIT_SINGLE = 20;

type Fetched<T> = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  data: T[] | null;
  retry: () => void;
};

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="mb-[12px] text-input font-bold text-ink">{children}</h2>;
}

function NoResults({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-[8px] px-[16px] py-[48px] text-center">
      <span className="flex size-[48px] items-center justify-center rounded-full bg-subtle text-muted">
        <Search size={22} strokeWidth={1.75} />
      </span>
      <h2 className="text-input font-bold text-ink">{title}</h2>
      <p className="text-sub text-muted">{text}</p>
    </div>
  );
}

function Results<T>({
  res,
  render,
  empty,
}: {
  res: Fetched<T>;
  render: (items: T[]) => ReactNode;
  empty: ReactNode;
}) {
  if (res.status === 'idle' || res.status === 'loading') return <ListSkeleton />;

  if (res.status === 'error') {
    return (
      <div role="alert" className="flex flex-col items-center gap-[8px] py-[32px] text-center">
        <p className="text-sub text-muted">جست‌وجو انجام نشد.</p>
        <button type="button" onClick={res.retry} className="cursor-pointer text-label font-bold text-primary">
          ادامه
        </button>
      </div>
    );
  }

  if (!res.data || res.data.length === 0) return <>{empty}</>;

  return <>{render(res.data)}</>;
}

export default function ExplorePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQ = (searchParams.get('q') ?? '').trim();
  const tab = parseExploreTab(searchParams.get('tab'));

  const [text, setText] = useState(urlQ);
  const textRef = useRef(text);
  textRef.current = text;

  const history = useSearchHistory();
  const { record } = history;
  const follows = useFollowStatuses();
  const [focused, setFocused] = useState(false);

  const hasHistoryContent = history.items.length > 0 || history.suggestions.length > 0;
  const showHistory = focused && text.trim() === '' && hasHistoryContent;

  const patchParams = useCallback(
    (patch: { q?: string; tab?: ExploreTab }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (patch.q !== undefined) {
            if (patch.q) next.set('q', patch.q);
            else next.delete('q');
          }
          if (patch.tab !== undefined) {
            if (patch.tab === 'all') next.delete('tab');
            else next.set('tab', patch.tab);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

const followMenu = useFollowMenu({
  onSuccess: () => {
    people.retry();
  },
  onUnfollowSuccess: (userId) => {
    follows.setStatus(userId, 'NONE');
  },
});

  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed === urlQ) return;
    const timer = window.setTimeout(() => patchParams({ q: trimmed }), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, urlQ, patchParams]);

  useEffect(() => {
    if (urlQ !== textRef.current.trim()) setText(urlQ);
  }, [urlQ]);

  const submitSearch = useCallback(() => {
    const q = textRef.current.trim();
    if (!q) return;
    patchParams({ q });
    record({ kind: 'QUERY', query: q });
  }, [patchParams, record]);

  function pickHistory(item: HistoryItem) {
    if (item.kind === 'QUERY') {
      setText(item.query);
      patchParams({ q: item.query });
      record({ kind: 'QUERY', query: item.query });
    } else {
      record({ kind: 'TAG', name: item.name }); 
    }
  }

  function openUser(user: SearchUser) {
    record({ kind: 'USER', userId: user.id });
    navigate(`/users/${encodeURIComponent(user.username)}`);
  }

function onFollowClick(user: SearchUser) {
  if (user.following === 'NONE') {
    void follows.follow(user.id);
  } else if (user.following === 'FOLLOWING') {
    followMenu.openMenu({
      id: user.id,
      username: user.username,
      isCloseFriend: user.isCloseFriend,
    });
  }
}

  

  const renderPeople = (users: SearchUser[]) => (
    <PeopleList
      users={follows.withStatus(users)}
      onOpen={openUser}
      onFollowClick={onFollowClick}
      isBusy={follows.isBusy}
    />
  );
  const renderTags = (tags: string[]) => <TagList tags={tags} onPick={(name) => record({ kind: 'TAG', name })} />;

  const hasQuery = urlQ.length > 0;
  const limit = tab === 'all' ? SECTION_LIMIT_ALL : SECTION_LIMIT_SINGLE;

  const people = useFetched(
    (signal) => searchPeople(urlQ, signal, limit),
    `people:${urlQ}:${limit}`,
    hasQuery && tab !== 'tags',
  );
  const tagResults = useFetched(
    (signal) => searchTags(urlQ, signal, limit),
    `tags:${urlQ}:${limit}`,
    tab === 'tags' || (hasQuery && tab === 'all'),
  );

  let body: ReactNode;

  if (tab === 'tags') {
    body = (
      <>
        {!hasQuery && <Heading>هشتگ‌های پرطرفدار</Heading>}
        <Results
          res={tagResults}
          render={renderTags}
          empty={<NoResults title="هشتگی پیدا نشد" text="هشتگ دیگری را امتحان کن." />}
        />
      </>
    );
  } else if (tab === 'people' && hasQuery) {
    body = (
      <>
        <Heading>افراد</Heading>
        <Results
          res={people}
          render={renderPeople}
          empty={<NoResults title="کسی پیدا نشد" text="نام یا نام کاربری دیگری را امتحان کن." />}
        />
      </>
    );
  } else {
    const peopleEmpty = people.status === 'ready' && !people.data?.length;
    const tagsEmpty = tagResults.status === 'ready' && !tagResults.data?.length;

    body = (
      <>
        {hasQuery && tab === 'all' && (
          <div className="mb-[24px] flex flex-col gap-[24px]">
            {!peopleEmpty && (
              <section>
                <Results res={people} render={renderPeople} empty={null} />
              </section>
            )}
            {!tagsEmpty && (
              <section>
                <Heading>هشتگ‌ها</Heading>
                <Results res={tagResults} render={renderTags} empty={null} />
              </section>
            )}
            {peopleEmpty && tagsEmpty && (
              <p className="py-[8px] text-center text-sub text-muted">نتیجه‌ای برای جست‌وجوی تو پیدا نشد.</p>
            )}
          </div>
        )}
        <Heading>برای کشف</Heading>
        <ExploreGrid fetchPage={fetchExplorePosts} listKey="explore" />
      </>
    );
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-[16px]">
        <ExploreSearchBar
          value={text}
          onChange={setText}
          onSubmit={submitSearch}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />

        {!showHistory && (
          <div>
            <ExploreTabs value={tab} onChange={(next) => patchParams({ tab: next })} />
          </div>
        )}

        {showHistory && (
          <SearchHistory
            items={history.items}
            onPick={pickHistory}
            onRemove={history.remove}
            onClear={history.clear}
            suggestions={
              history.suggestions.length > 0 ? (
                <PeopleList
                  users={follows.withStatus(history.suggestions)}
                  onOpen={openUser}
                  onFollowClick={onFollowClick}
                  isBusy={follows.isBusy}
                />
              ) : null
            }
          />
        )}
        <div hidden={showHistory}>{body}</div>
      </div>

      <FollowMenuDialog
  open={followMenu.isOpen}
  onOpenChange={(open) => {
    if (!open) followMenu.closeMenu();
  }}
  username={followMenu.menuUser?.username ?? ""}
  isCloseFriend={followMenu.menuUser?.isCloseFriend ?? false}
  onToggleCloseFriend={followMenu.toggleCloseFriend}
  onUnfollow={followMenu.unfollow}
  onBlock={followMenu.block}
/>

    </AppShell>
  );
}
