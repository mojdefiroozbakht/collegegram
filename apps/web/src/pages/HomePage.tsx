import AppShell from '../components/layout/AppShell';
import { useAuth } from '../context/auth';
import HomeFeed from '../components/feed/HomeFeed';
import StoryTray from '../components/story/StoryTray';

export default function HomePage() {
  const { logout } = useAuth();

  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[16px]">
        <StoryTray />
        <HomeFeed />
      </div>

      <div className="flex justify-center pt-[8px] lg:hidden">
        <button type="button" onClick={logout} className="cursor-pointer text-sub font-bold text-primary">
          خروج
        </button>
      </div>
    </AppShell>
  );
}
