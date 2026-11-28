import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { safeImageSrc } from '../../lib/posts';
import { faNumber } from '../../lib/createPost';

export default function MediaSlider({ media }: { media: { position: number; url: string }[] }) {
  const [index, setIndex] = useState(0);
  const current = media[Math.min(index, media.length - 1)];
  const src = current ? safeImageSrc(current.url) : null;

  return (
    <div className="relative flex size-full items-center justify-center bg-black">
      {src && <img key={current?.position} src={src} alt="" className="max-h-full w-full object-contain" />}
      {media.length > 1 && (
        <>
          <bdi
            dir="ltr"
            className="absolute top-[12px] right-[12px] rounded-full bg-black/55 px-[8px] py-[2px] text-[11px] leading-[16px] text-white"
          >
            {faNumber(index + 1)}/{faNumber(media.length)}
          </bdi>
          {index > 0 && (
            <button
              type="button"
              aria-label="عکس قبلی"
              onClick={() => setIndex(index - 1)}
              className="absolute top-1/2 right-[10px] flex size-[32px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/85 text-ink"
            >
              <ChevronRight size={18} />
            </button>
          )}
          {index < media.length - 1 && (
            <button
              type="button"
              aria-label="عکس بعدی"
              onClick={() => setIndex(index + 1)}
              className="absolute top-1/2 left-[10px] flex size-[32px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/85 text-ink"
            >
              <ChevronLeft size={18} />
            </button>
          )}
          <span className="absolute bottom-[10px] left-1/2 flex -translate-x-1/2 gap-[4px]">
            {media.map((item, i) => (
              <span key={item.position} className={`size-[6px] rounded-full ${i === index ? 'bg-white' : 'bg-white/50'}`} />
            ))}
          </span>
        </>
      )}
    </div>
  );
}
