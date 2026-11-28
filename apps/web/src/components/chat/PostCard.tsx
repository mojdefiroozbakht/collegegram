import { usePostDetail } from '../../context/postDetail';
import Avatar from '../ui/Avatar';
import { displayNameOf, type SharedPostPreview } from '../../lib/chat';
import { safeImageSrc } from '../../lib/posts';

type Props = {
  post: SharedPostPreview;
};

export default function PostCard({ post }: Props) {
  const { openPost } = usePostDetail();

  if (!post.available) {
    return (
      <div className="w-[220px] rounded-[16px] border border-outline-variant bg-surface px-[14px] py-[16px] text-center text-[12.5px] text-muted">
        این پست در دسترس نیست.
      </div>
    );
  }

  const authorName = displayNameOf(post.author);
  const coverSrc = safeImageSrc(post.coverUrl);

  return (
    <button
      type="button"
      onClick={() => openPost(post.id)}
      className="flex w-[220px] cursor-pointer flex-col overflow-hidden rounded-[16px] border border-outline-variant bg-surface text-right transition-opacity hover:opacity-95"
    >
      <div className="flex items-center gap-[8px] px-[10px] py-[8px]">
        <Avatar src={post.author.avatarUrl} name={authorName} size={24} />
        <span className="truncate text-[12.5px] leading-[18px] font-bold text-ink">
          {authorName}
        </span>
      </div>

      <div className="h-[160px] w-full bg-subtle">
        {coverSrc && (
          <img
            src={coverSrc}
            alt={`پست ${authorName}`}
            referrerPolicy="no-referrer"
            draggable={false}
            className="size-full object-cover"
          />
        )}
      </div>

      {post.caption && (
        <p className="truncate px-[10px] py-[8px] text-[12.5px] leading-[18px] text-ink">
          {post.caption}
        </p>
      )}
    </button>
  );
}
