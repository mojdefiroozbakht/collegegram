const SKELETON_ROWS = 6;

export default function NotificationsSkeleton({
  rows = SKELETON_ROWS,
}: {
  rows?: number;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="در حال بارگذاری"
      className="flex w-full flex-col gap-[4px]"
    >
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex h-[64px] w-full items-center gap-[12px] px-[16px] py-[10px]"
        >
          <div className="size-[44px] shrink-0 animate-pulse rounded-full bg-[#EFEDE8]" />

          <div className="flex h-[30px] w-[160px] min-w-0 flex-col items-start gap-[8px]">
            <div className="h-[12px] w-full animate-pulse rounded-[6px] bg-[#EFEDE8]" />
            <div className="h-[10px] w-[100px] max-w-full animate-pulse rounded-[6px] bg-[#EBE9E4]" />
          </div>

          <div className="h-[44px] flex-1" />
        </div>
      ))}
    </div>
  );
}
