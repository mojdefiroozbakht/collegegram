import { Pencil, Settings, Share2, UserRound } from "lucide-react";
import type { ReactNode } from "react";

import ProfileTabs from "./ProfileTabs";

import { Modal } from "./Modal";
import { EditProfileForm } from "../profile/EditProfileForm";
import type { Profile } from "../../types/profile";
import type { FollowListKind } from "../../lib/users";

type OwnProfileProps = {
  username?: string;
  fullName?: string;
  avatarUrl?: string;
  postsCount?: number;
  followersCount?: number;
  followingCount?: number;
  bio?: string;
  onProfileUpdate: (updatedProfile: Profile) => void;
  onEdit?: () => void;
  onSettings?: () => void;
  onShare?: () => void;
  postsPanel?: ReactNode;
  savedPanel?: ReactNode;
  onOpenList?: (kind: FollowListKind) => void;
};

export default function OwnProfile({
  username,
  fullName,
  avatarUrl,
  postsCount = 0,
  followersCount = 0,
  followingCount = 0,
  bio = "هنوز بیویی ننوشته‌ای.",
  onProfileUpdate,
  onEdit,
  onSettings,
  onShare,
  postsPanel,
  savedPanel,
  onOpenList,
}: OwnProfileProps) {
  const numberFormat = new Intl.NumberFormat("fa-IR");

  const stats: { label: string; value: number; kind?: FollowListKind }[] = [
    { label: "پست", value: postsCount },
    { label: "دنبال‌کننده", value: followersCount, kind: "followers" },
    { label: "دنبال‌شده", value: followingCount, kind: "following" },
  ];

  return (
    <section dir="rtl" className="w-full max-w-[696px] bg-white text-[#1C1917]">
      {/* Profile information */}
      <div className="flex h-[190px] flex-col gap-6">
        <div className="flex h-[126px] items-start gap-8">
          {/* Avatar and identity */}
          <div className="flex shrink-0 items-start gap-8">
            <div className="flex h-[88px] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F8F7F4]">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={`تصویر پروفایل ${fullName}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound
                  size={36}
                  strokeWidth={1.5}
                  className="text-[#78716C]"
                />
              )}
            </div>

            <div className="flex w-[219px] flex-col gap-[10px]">
              <span className="text-[13px] leading-[22px] text-[#57534E]">
                {username}
              </span>

              {fullName && (
                <h2 className="text-[20px] font-bold leading-[30px]">
                  {fullName}
                </h2>
              )}

              <div className="flex items-center gap-6">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    role={stat.kind && onOpenList ? "button" : undefined}
                    tabIndex={stat.kind && onOpenList ? 0 : undefined}
                    onClick={() => stat.kind && onOpenList?.(stat.kind)}
                    className={`flex items-center gap-1 whitespace-nowrap ${stat.kind && onOpenList ? "cursor-pointer" : ""}`}
                  >
                    <span className="text-[14px] font-bold leading-[22px]">
                      {numberFormat.format(stat.value)}
                    </span>

                    <span className="text-[13px] leading-[22px] text-[#57534E]">
                      {stat.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Flexible empty space */}
          <div className="flex-1" />
        </div>

        {/* Bio */}
        <p className="text-[14px] leading-6 text-[#78716C]">{bio}</p>
      </div>

      {/* Profile actions */}
      <div className="mt-6 flex h-[40px] items-center gap-2">
        <Modal
          trigger={
            <button
              type="button"
              onClick={onEdit}
              className="flex h-[36px] flex-1 items-center justify-center gap-2 rounded-full border border-[#E6E2DC] bg-white px-4 text-[13px] font-bold leading-[18px] text-[#1C1917] transition-colors hover:bg-[#F8F7F4]"
            >
              <Pencil size={18} strokeWidth={1.8} />
              <span>ویرایش پروفایل</span>
            </button>
          }
          title="ویرایش پروفایل"
          content={(onClose) => (
            <EditProfileForm
              onClose={onClose}
              onProfileUpdate={onProfileUpdate}
            />
          )}
        />

        <button
          type="button"
          onClick={onSettings}
          aria-label="تنظیمات پروفایل"
          className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F8F7F4] text-[#1C1917] transition-colors hover:bg-[#E6E2DC]"
        >
          <Settings size={22} strokeWidth={1.8} />
        </button>

        <button
          type="button"
          onClick={onShare}
          aria-label="اشتراک‌گذاری پروفایل"
          className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F8F7F4] text-[#1C1917] transition-colors hover:bg-[#E6E2DC]"
        >
          <Share2 size={22} strokeWidth={1.8} />
        </button>
      </div>

      {/* Profile tabs */}
      <div className="mt-6">
        <ProfileTabs postsPanel={postsPanel} savedPanel={savedPanel} />
      </div>
    </section>
  );
}
