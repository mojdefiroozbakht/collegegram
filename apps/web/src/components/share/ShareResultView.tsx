import { useState } from 'react';
import { Ellipsis } from 'lucide-react';
import AppShell from '../layout/AppShell';
import Avatar from '../ui/Avatar';
import PostActions from '../post/PostActions';
import { Bubble } from '../story/StoryTray';
import { Carousel } from '../feed/HomeFeed';
import { usePostDetail } from '../../context/postDetail';
import type { Engagement } from '../../lib/postDetail';
import pouyaUrl from '../../assets/share/pouya.svg?no-inline';
import negarUrl from '../../assets/share/negar.svg?no-inline';
import aliUrl from '../../assets/share/ali.svg?no-inline';
import saraUrl from '../../assets/share/sara.svg?no-inline';
import isfahanUrl from '../../assets/share/isfahan.jpg';

// The supplied Isfahan post image, used for every slide on both breakpoints.
const POST_ID = 5;
const MEDIA = [
  { position: 0, url: isfahanUrl },
  { position: 1, url: isfahanUrl },
  { position: 2, url: isfahanUrl },
];

type Story = { name: string; avatar: string; ring: string };

// Desktop: per the design, Pouya's image is used for the other story avatars.
const DESKTOP_STORIES: Story[] = [
  { name: 'پویا', avatar: pouyaUrl, ring: 'border-outline' },
  { name: 'علی کاظمی', avatar: pouyaUrl, ring: 'border-outline' },
  { name: 'نگار موسوی', avatar: pouyaUrl, ring: 'border-outline' },
  { name: 'امیر کریمی', avatar: pouyaUrl, ring: 'border-outline' },
  { name: 'سارا تهرانی', avatar: pouyaUrl, ring: 'border-outline' },
];

// Mobile: reuse the supplied story avatar assets, with the design's ring colors.
const MOBILE_STORIES: Story[] = [
  { name: 'پویا', avatar: pouyaUrl, ring: 'border-outline' },
  { name: 'علی کاظمی', avatar: aliUrl, ring: 'border-outline' },
  { name: 'نگار موسوی', avatar: negarUrl, ring: 'border-[#E26330]' },
  { name: 'امیر کریمی', avatar: pouyaUrl, ring: 'border-[#E26330]' },
  { name: 'سارا تهرانی', avatar: saraUrl, ring: 'border-[#22C55E]' },
];

function StoryRow({ stories, className }: { stories: Story[]; className: string }) {
  return (
    <div
      role="list"
      className={`flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}
    >
      <Bubble
        label="استوری شما"
        avatar={pouyaUrl}
        ring="border-transparent"
        onOpen={() => undefined}
        onAdd={() => undefined}
      />
      {stories.map((story) => (
        <Bubble
          key={story.name}
          label={story.name}
          avatar={story.avatar}
          ring={story.ring}
          onOpen={() => undefined}
        />
      ))}
    </div>
  );
}

export default function ShareResultView() {
  const { openPost } = usePostDetail();
  const [engagement, setEngagement] = useState<Engagement>({
    likesCount: 2,
    commentsCount: 4,
    viewerHasLiked: false,
    viewerHasSaved: false,
  });

  return (
    <AppShell>
      <div dir="rtl" className="mx-auto flex w-full max-w-[560px] flex-col gap-[24px]">
        <StoryRow stories={DESKTOP_STORIES} className="hidden gap-[12px] py-[4px] lg:flex" />
        <StoryRow stories={MOBILE_STORIES} className="gap-[8px] py-[8px] lg:hidden" />

        <article className="flex min-w-0 flex-col gap-[4px]">
          <header className="flex h-[66px] items-center gap-[10px]">
            <div className="flex size-[46px] shrink-0 items-center justify-center rounded-full border-2 border-[#E26330]">
              <Avatar src={saraUrl} name="سارا تهرانی" size={40} />
            </div>
            <div className="flex min-w-0 flex-col">
              <bdi className="truncate text-[14px] leading-[22px] font-bold text-ink">سارا تهرانی</bdi>
              <span className="text-[12px] leading-[18px] text-muted">
                <span className="hidden lg:inline">۲ ساعت پیش</span>
                <span className="lg:hidden">اصفهان · ۲ ساعت پیش</span>
              </span>
            </div>
            <div className="flex-1" />
            <button
              type="button"
              aria-label="گزینه‌های بیشتر"
              className="flex size-[32px] shrink-0 items-center justify-center rounded-full text-ink hover:bg-subtle"
            >
              <Ellipsis size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </header>

          <div className="-mx-[16px] lg:mx-0">
            <Carousel
              media={MEDIA}
              name="سارا تهرانی"
              priority={false}
              aspect={560 / 616}
              roundedClassName="rounded-none lg:rounded-[16px]"
            />
          </div>

          <PostActions
            postId={POST_ID}
            engagement={engagement}
            commentsDisabled={false}
            onChange={(patch) => setEngagement((current) => ({ ...current, ...patch }))}
            onComment={() => openPost(POST_ID)}
            shareUrl="/users/sara.tehrani"
          />

          <p className="text-[13px] leading-[22px] break-words text-ink">
            <bdi className="font-semibold">سارا تهرانی</bdi>{' '}
            <bdi>غروب امروز بین این دو قوس؛ اصفهان هیچ‌وقت تکراری نمی‌شود.</bdi>
          </p>

          <div className="pb-[8px]">
            <button
              type="button"
              onClick={() => openPost(POST_ID)}
              className="cursor-pointer text-[12px] leading-[18px] text-muted"
            >
              دیدن هر ۴ دیدگاه
            </button>
          </div>
        </article>
      </div>
    </AppShell>
  );
}
