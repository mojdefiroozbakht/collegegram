import { Layers } from 'lucide-react';
import { safeImageSrc, type PostTile as Tile } from '../../lib/posts';

export default function PostTile({ post, onOpen }: { post: Tile; onOpen?: () => void }) {
    const src = safeImageSrc(post.coverUrl);

    const content = (
        <>
            {src && (
                <img
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="size-full object-cover"
                />
            )}
            {post.mediaCount > 1 && (
                <span role="img" aria-label="چند تصویر" className="absolute top-[8px] right-[8px] text-white drop-shadow">
                <Layers size={18} strokeWidth={2} />
                </span>
            )}
        </>
    );

    if (onOpen) {
        return (
            <button
                type="button"
                onClick={onOpen}
                aria-label="نمایش پست"
                className="relative block aspect-square cursor-pointer select-none overflow-hidden bg-subtle transition-opacity hover:opacity-90"
            >
                {content}
            </button>
        );
    }

    return <div className="relative aspect-square select-none overflow-hidden bg-subtle">{content}</div>;
}
