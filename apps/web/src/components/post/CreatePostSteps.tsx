import { useEffect, useId, useRef, useState, type DragEvent, type PointerEvent, } from 'react';
import { Image as ImageIcon, Move, Plus, RefreshCcw, Upload, X } from 'lucide-react';
import {
    CAPTION_MAX,
    MAX_SLIDES,
    PREVIEW_WIDTH,
    RATIOS,
    ZOOM_MAX,
    ZOOM_MIN,
    cropGeometry,
    drawSlide,
    faNumber,
    frameSize,
    loadImage,
    type CropSettings,
    type DetailsPatch,
    type Ratio,
    type Slide,
} from '../../lib/createPost';

const ACCEPT = 'image/jpeg,image/png,image/webp';

export function DropZone({ onFiles }: { onFiles: (files: File[]) => void }) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);

    function handleDrop(event: DragEvent<HTMLDivElement>) {
        event.preventDefault();
        setOver(false);
        onFiles(Array.from(event.dataTransfer.files));
    }

    return (
        <div className="flex flex-1 flex-col p-[20px]">
        <div
            onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={handleDrop}
            className={`flex flex-1 flex-col items-center justify-center gap-[10px] rounded-[16px] border-[1.5px] border-dashed p-[24px] text-center transition-colors ${
            over ? 'border-primary bg-active/40' : 'border-outline bg-surface-low'
            }`}
        >
            <span className="flex size-[44px] items-center justify-center rounded-full bg-surface text-primary shadow-sm">
            <ImageIcon size={22} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2 className="text-input font-bold text-ink">عکس را اینجا رها کن</h2>
            <p className="text-sub text-muted"> تا {faNumber(MAX_SLIDES)} عکس برای پست </p>
            <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-[4px] inline-flex h-[40px] cursor-pointer items-center gap-[8px] rounded-full bg-primary px-[20px] text-[13px] font-bold text-on-primary transition-opacity hover:opacity-90"
            >
            <Upload size={16} strokeWidth={2} aria-hidden="true" />
            انتخاب از دستگاه
            </button>
            <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            hidden
            onChange={(event) => {
                onFiles(Array.from(event.target.files ?? []));
                event.target.value = '';
            }}
            />
        </div>
        </div>
    );
}

function CropCanvas({
    slide,
    ratio,
    interactive,
    onPan,
}: {
    slide: Slide;
    ratio: Ratio;
    interactive: boolean;
    onPan: (panX: number, panY: number) => void;
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
    const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const [dragging, setDragging] = useState(false);
    const { w, h } = frameSize(PREVIEW_WIDTH, ratio);

    useEffect(() => {
        let cancelled = false;
        loadImage(slide.url).then(
        (img) => {
            if (cancelled) return;
            imageRef.current = img;
            setFailed(false);
            setLoadedUrl(slide.url);
        },
        () => {
            if (!cancelled) setFailed(true);
        },
        );
        return () => {
        cancelled = true;
        };
    }, [slide.url]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        const img = imageRef.current;
        if (!img || loadedUrl !== slide.url) {
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return;
        }
        ctx.imageSmoothingQuality = 'high';
        drawSlide(ctx, img, canvas.width, canvas.height, slide.crop);
    }, [loadedUrl, slide.url, slide.crop, w, h]);

    function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
        if (!interactive) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { x: event.clientX, y: event.clientY, panX: slide.crop.panX, panY: slide.crop.panY };
        setDragging(true);
    }

    function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
        const drag = dragRef.current;
        const img = imageRef.current;
        const canvas = canvasRef.current;
        if (!drag || !img || !canvas) return;
        const scale = canvas.width / canvas.getBoundingClientRect().width;
        const g = cropGeometry(img.naturalWidth, img.naturalHeight, slide.crop.rotation, slide.crop.zoom, canvas.width, canvas.height);
        const dx = (event.clientX - drag.x) * scale;
        const dy = (event.clientY - drag.y) * scale;
        onPan(g.ox > 0 ? drag.panX + dx / g.ox : 0, g.oy > 0 ? drag.panY + dy / g.oy : 0);
    }

    function endDrag() {
        dragRef.current = null;
        setDragging(false);
    }

    return (
        <div className="relative">
        <canvas
            ref={canvasRef}
            width={w}
            height={h}
            role="img"
            tabIndex={interactive ? 0 : -1}
            aria-label={interactive ? 'کادر برش؛ با ماوس بکش یا از کلیدهای جهت‌دار استفاده کن' : 'پیش‌نمایش عکس'}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className={`block h-[300px] w-auto touch-none rounded-[12px] sm:h-[340px] md:h-[380px] ${
            interactive ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''
            }`}
        />

        {interactive && (
            <div className="pointer-events-none absolute inset-0">
            <span className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
            <span className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
            <span className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
            <span className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
            <span className="absolute top-0 left-0 size-[16px] border-t-2 border-l-2 border-white" />
            <span className="absolute top-0 right-0 size-[16px] border-t-2 border-r-2 border-white" />
            <span className="absolute bottom-0 left-0 size-[16px] border-b-2 border-l-2 border-white" />
            <span className="absolute right-0 bottom-0 size-[16px] border-r-2 border-b-2 border-white" />

            {dragging ? 
            <span className="absolute bottom-[12px] left-1/2 flex -translate-x-1/2 items-center gap-[6px] rounded-full bg-black/60 px-[10px] py-[4px] text-[11px] text-white">
                <Move size={12} aria-hidden="true" />
                 در حال جابه‌جایی...
            </span>
            :<span className="absolute top-1/2 left-1/2 flex -translate-x-1/2 items-center gap-[6px] rounded-full bg-black/60 px-[10px] py-[4px] text-[11px] text-white">
                <Move size={12} aria-hidden="true" />
                 بکش تا جابه‌جا شود
            </span>
            }

            </div>
        )}

        {failed && (
            <p className="absolute inset-0 flex items-center justify-center rounded-[12px] bg-black/60 p-[12px] text-center text-sub text-white">
            این عکس نمایش داده نشد.
            </p>
        )}
        </div>
    );
}

type PreviewPaneProps = {
    slides: Slide[];
    current: number;
    ratio: Ratio;
    interactive: boolean;
    canRemove: boolean
    onSelect: (index: number) => void;
    onAdd: (files: File[]) => void;
    onRemove: (id: string) => void;
    onPan: (panX: number, panY: number) => void;
    showAdd: boolean;
};

export function PreviewPane({
    slides,
    current,
    ratio,
    interactive,
    canRemove,
    onSelect,
    onAdd,
    onRemove,
    onPan,
    showAdd,
}: PreviewPaneProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const slide = slides[current];

    return (
        <div className="relative flex min-h-[420px] flex-1 flex-col bg-show text-show-text md:min-h-0">
        <span className="absolute top-[12px] right-[16px] text-[11px] leading-[16px] text-show-text/80">
            اسلاید {faNumber(current + 1)} از {faNumber(slides.length)}
        </span>
        <span className="absolute top-[12px] left-[16px] text-[11px] leading-[16px] text-show-text/80">
            {RATIOS[ratio].label}
        </span>

        <div className="flex flex-1 items-center justify-center px-[16px] pt-[40px] pb-[8px]">
            {slide && <CropCanvas slide={slide} ratio={ratio} interactive={interactive} onPan={onPan} />}
        </div>

        <div className="flex items-center gap-[8px] px-[12px] pb-[12px]">
            {slides.map((item, index) => (
            <div key={item.id} className="relative">
                <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={index === current ? 'true' : undefined}
                className={`block size-[48px] cursor-pointer overflow-hidden rounded-[8px] border-2 ${
                    index === current ? 'border-primary' : 'border-transparent opacity-80 hover:opacity-100'
                }`}
                >
                <img src={item.url} alt="" draggable={false} className="size-full object-cover" />
                </button>
                {canRemove && (
                <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    aria-label={`حذف اسلاید ${faNumber(index + 1)}`}
                    className="absolute -top-[6px] -right-[6px] flex size-[20px] cursor-pointer items-center justify-center rounded-full bg-black text-white"
                >
                    <X size={12} strokeWidth={2.5} aria-hidden="true" />
                </button>
                )}
            </div>
            ))}

            {showAdd && (
                <>
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={slides.length >= MAX_SLIDES}
                        aria-label="افزودن عکس"
                        className="flex size-[48px] cursor-pointer items-center justify-center rounded-[8px] border border-dashed border-show-text/50 text-show-text disabled:cursor-not-allowed disabled:opacity-40"
                        >
                        <Plus size={18} aria-hidden="true" />
                        </button>
                        <input
                        ref={inputRef}
                        type="file"
                        accept={ACCEPT}
                        multiple
                        hidden
                        onChange={(event) => {
                            onAdd(Array.from(event.target.files ?? []));
                            event.target.value = '';
                        }}
                        />
                </>
            )}
        
            
        </div>
        </div>
    );
}

export function SizePanel({
    ratio,
    crop,
    onRatio,
    onZoom,
    onRotate,
    onReset,
}: {
    ratio: Ratio;
    crop: CropSettings;
    onRatio: (ratio: Ratio) => void;
    onZoom: (zoom: number) => void;
    onRotate: () => void;
    onReset: () => void;
}) {
    const zoomId = useId();

    return (
        <div className="flex flex-col gap-[20px] p-[20px] md:w-[440px] md:shrink-0 md:overflow-y-auto">
        <section className="flex flex-col gap-[10px]">
            <div className="flex items-baseline justify-between">
            <h3 className="text-[13px] font-bold text-ink">نسبت تصویر</h3>
            <span className="text-[11px] text-muted">برای همه‌ی اسلایدها یکی است</span>
            </div>
            <div role="radiogroup" aria-label="نسبت تصویر" className="flex gap-[8px]">
            {(Object.keys(RATIOS) as Ratio[]).map((key) => {
                const active = key === ratio;
                return (
                <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onRatio(key)}
                    className={`h-[34px] cursor-pointer rounded-full border-[1.5px] px-[14px] text-[12px] font-semibold ${
                    active ? 'border-primary bg-active/50 text-primary' : 'border-outline bg-surface text-ink'
                    }`}
                >
                    {RATIOS[key].label} · {RATIOS[key].title}
                </button>
                );
            })}
            </div>
        </section>

        <section className="flex flex-col gap-[10px]">
            <div className="flex items-baseline justify-between">
            <label htmlFor={zoomId} className="text-[13px] font-bold text-ink">
                بزرگ‌نمایی
            </label>
            <span className="text-[11px] text-muted">{faNumber(Math.round(crop.zoom * 100))}٪</span>
            </div>
            <input
            id={zoomId}
            type="range"
            min={ZOOM_MIN * 100}
            max={ZOOM_MAX * 100}
            step={1}
            value={Math.round(crop.zoom * 100)}
            onChange={(event) => onZoom(Number(event.target.value) / 100)}
            className="w-full cursor-pointer accent-primary"
            />
        </section>

        <p className="flex items-start gap-[6px] text-[11px] leading-[18px] text-muted">
            <Move size={14} className="mt-[2px] shrink-0" aria-hidden="true" />
            بعد از بزرگ‌نمایی، تصویر را داخل کادر بکش تا جای دلخواه دیده شود.
        </p>

        <div className="flex items-center gap-[20px]">
            <button
            type="button"
            onClick={onRotate}
            className="inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-full border border-outline px-[14px] text-[12px] font-semibold text-ink hover:bg-subtle"
            >
            <RefreshCcw size={16} aria-hidden="true" />
            چرخش ۹۰ درجه
            </button>
            <button type="button" onClick={onReset} className="cursor-pointer text-[12px] font-bold text-primary">
            بازنشانی
            </button>
        </div>
        </div>
    );
}

export function Switch({
    title,
    description,
    checked,
    onChange,
}: {
    title: string;
    description: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}) {
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-[12px]">
        <div className="flex flex-col gap-[2px]">
            <span id={`${id}-title`} className="text-[13px] font-bold text-ink">
            {title}
            </span>
            <span id={`${id}-desc`} className="text-[11px] leading-[18px] text-muted">
            {description}
            </span>
        </div>
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-desc`}
            onClick={() => onChange(!checked)}
            className={`relative h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full transition-colors ${
            checked ? 'bg-primary' : 'bg-outline'
            }`}
        >
            <span
            className={`absolute top-[3px] right-[3px] size-[18px] rounded-full bg-white shadow transition-transform ${
                checked ? '-translate-x-[18px]' : ''
            }`}
            />
        </button>
        </div>
    );
}

export function CaptionPanel({
    caption,
    tagsText,
    closeFriendsOnly,
    commentsDisabled,
    problem,
    onChange,
}: {
    caption: string;
    tagsText: string;
    closeFriendsOnly: boolean;
    commentsDisabled: boolean;
    problem: string | null;
    onChange: (patch: DetailsPatch) => void;
}) {
    const captionId = useId();
    const tagsId = useId();
    const field =
        'w-full rounded-field border-[1.5px] border-outline bg-surface-low px-[14px] text-input text-ink outline-none focus:border-primary';

    return (
        <div className="flex flex-col gap-[16px] p-[20px] md:w-[440px] md:shrink-0 md:overflow-y-auto">
        <div className="flex flex-col gap-[6px]">
            <div className="flex items-baseline justify-between">
            <label htmlFor={captionId} className="text-[13px] font-bold text-ink">
                توضیح پست
            </label>
            <span className="text-[11px] text-muted">
                {faNumber(caption.length)} از {faNumber(CAPTION_MAX)}
            </span>
            </div>
            <textarea
            id={captionId}
            dir="auto"
            rows={4}
            maxLength={CAPTION_MAX}
            value={caption}
            onChange={(event) => onChange({ caption: event.target.value })}
            className={`${field} resize-none py-[10px]`}
            />
        </div>

        <div className="flex flex-col gap-[6px]">
            <label htmlFor={tagsId} className="text-[13px] font-bold text-ink">
            تگ
            </label>
            <input
            id={tagsId}
            dir="auto"
            type="text"
            maxLength={1000}
            value={tagsText}
            onChange={(event) => onChange({ tagsText: event.target.value })}
            className={`${field} h-[44px]`}
            />
        </div>

        <Switch
            title="فقط برای جمع صمیمی"
            description="این پست با نشان سبز جمع صمیمی دیده می‌شود."
            checked={closeFriendsOnly}
            onChange={(value) => onChange({ closeFriendsOnly: value })}
        />
        <Switch
            title="بستن دیدگاه‌ها"
            description="اگر نمی‌خواهی زیر پست بحث شود."
            checked={commentsDisabled}
            onChange={(value) => onChange({ commentsDisabled: value })}
        />

        {problem && (
            <p role="alert" className="text-[11px] text-error">
            {problem}
            </p>
        )}
        </div>
    );
}