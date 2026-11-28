import { Link, useParams } from 'react-router';
import { ArrowRight } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import ExploreGrid from '../components/explore/ExploreGrid';
import { fetchTagPosts } from '../lib/explore';

export default function TagPostsPage() {
  const { name = '' } = useParams();

  return (
    <AppShell>
      <div className="flex flex-col gap-[16px]">
        <div className="flex items-center gap-[8px]">
          <Link
            to="/explore"
            aria-label="بازگشت به کاوش"
            className="flex size-[40px] shrink-0 items-center justify-center rounded-full text-ink hover:bg-surface-low"
          >
            <ArrowRight size={22} strokeWidth={1.75} />
          </Link>
          <h1 className="truncate text-input font-bold text-ink">#{name}</h1>
        </div>

        <ExploreGrid
          fetchPage={(cursor, signal) => fetchTagPosts(name, cursor, signal)}
          listKey={`tag:${name}`}
        />
      </div>
    </AppShell>
  );
}
