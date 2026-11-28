import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Smile, User as UserIcon, Link as LinkIcon, Lock } from "lucide-react";

import { useAuth } from "../../context/auth";

import TextField from "../ui/TextField";
import Button from "../ui/Button";

import { api, ApiError } from "../../lib/apiClient";
import { useToast } from "../ui/Toast";
import type { Profile } from "../../types/profile";
const WEBSITE_REGEX = /^([a-z0-9-]+\.)+[a-z]{2,}$/i;
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

interface EditProfileFormProps {
  onClose: () => void;
  onProfileUpdate: (updatedProfile: Profile) => void;
}

const editProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "نام نمایشی را وارد کن.")
    .max(50, "نام نمایشی نباید بیشتر از ۵۰ کاراکتر باشد"),

  bio: z.string().max(150, "بیو نباید بیشتر از ۱۵۰ کاراکتر باشد"),

  website: z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") return true;
      const url =
        value.startsWith("http://") || value.startsWith("https://")
          ? value
          : `https://${value}`;
      return z.url({ hostname: WEBSITE_REGEX }).safeParse(url).success;
    }, "نشانی معتبر نیست؛ مثلاً collegegram.ir/name"),
  isPrivate: z.boolean(),
});

type EditProfileFormValues = z.infer<typeof editProfileSchema>;

export function EditProfileForm({
  onClose,
  onProfileUpdate,
}: EditProfileFormProps) {
  const { user, updateUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedAvatar, setSelectedAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState("");
  const [submitError, setSubmitError] = useState("");

  const form = useForm<EditProfileFormValues>({
    resolver: zodResolver(editProfileSchema),
    mode: "onBlur",
    defaultValues: { displayName: "", bio: "", website: "", isPrivate: false },
  });

  useEffect(() => {
    if (user) {
      form.reset({
        displayName: user.displayName ?? "",
        bio: user.bio ?? "",
        website: user.website ?? "",
        isPrivate: user.isPrivate ?? false,
      });
    }
  }, [user, form.reset]);

  useEffect(() => {
    if (!selectedAvatar) {
      setAvatarPreview(null);
      return;
    }

    const previewUrl = URL.createObjectURL(selectedAvatar);
    setAvatarPreview(previewUrl);

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [selectedAvatar]);

  async function onSubmit(values: EditProfileFormValues) {

    if (!user) return;

    setSubmitError("");

    try {
      if (selectedAvatar) {
        const formData = new FormData();
        formData.append("avatar", selectedAvatar);
        await api("/profile/me/avatar", { method: "PUT", body: formData });
      }

      const { profile } = await api<{
        profile: Profile;
      }>("/profile/me", {
        method: "PATCH",
        body: values,
      });

      updateUser({ ...user, ...profile });
      onProfileUpdate(profile);
      onClose();
      showToast("پروفایل با موفقیت به‌روز شد.");
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(error.message);
      } else {
        setSubmitError("ذخیره اطلاعات با مشکل مواجه شد. دوباره تلاش کن.");
      }
    }
  }

  const bioLength = form.watch("bio").length;
  const { showToast } = useToast();
  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex min-h-0 flex-1 flex-col"
    >
      {/* اسکرول */}
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-5 pb-2 pt-5">
        {/* avatar */}
        <div className="flex items-center gap-3 rounded-[14px] border border-[#EBE9E4] bg-[#F8F7F4] px-[14px] py-3">
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EFEDE8]">
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt="پیش‌نمایش عکس پروفایل"
                className="size-full object-cover"
              />
            ) : user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt=""
                className="size-full object-cover"
              />
            ) : (
              <UserIcon
                size={24}
                className="text-[#78716C]"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-bold leading-[22px] text-[#1C1917]">
              عکس پروفایل
            </span>
            <span className="text-xs leading-[18px] text-[#57534E]">
              مربعی یا عمودی، حداکثر ۵ مگابایت
            </span>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="ms-auto h-9 rounded-full px-4 text-[13px] font-bold leading-[18px] text-[#D43A0C]"
          >
            تغییر عکس
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];

              if (!file) return;

              if (!file.type.startsWith("image/")) {
                setAvatarError("لطفاً یک فایل تصویری انتخاب کن.");
                event.target.value = "";
                return;
              }

              if (file.size > MAX_AVATAR_SIZE) {
                setAvatarError("حجم عکس نباید بیشتر از ۵ مگابایت باشد.");
                event.target.value = "";
                return;
              }

              setAvatarError("");
              setSelectedAvatar(file);
            }}
          />
          {/*اعتبار سنجی حجم عکس */}
        </div>
        {avatarError && (
          <p role="alert" className="text-xs text-error">
            {avatarError}
          </p>
        )}

        <Controller
          control={form.control}
          name="isPrivate"
          render={({ field }) => (
            <div className="flex items-center gap-3 rounded-[14px] border border-[#EBE9E4] bg-[#F8F7F4] px-[14px] py-3">
              <Lock
                size={20}
                className="shrink-0 text-[#78716C]"
                aria-hidden="true"
              />

              <div className="flex flex-col gap-0.5">
                <span
                  id="private-label"
                  className="text-sm font-bold leading-[22px] text-[#1C1917]"
                >
                  پروفایل خصوصی
                </span>
                <span
                  id="private-desc"
                  className="text-xs leading-[18px] text-[#57534E]"
                >
                  فقط دنبال‌کنندگانی که تأیید می‌کنی پست‌هایت را می‌بینند.
                </span>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={field.value}
                onClick={() => field.onChange(!field.value)}
                className={`ms-auto relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D43A0C] focus-visible:ring-offset-2 ${
                  field.value ? "bg-[#D43A0C]" : "bg-[#D6D3CD]"
                }`}
              >
                <span
                  className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
                    field.value ? "end-0.5" : "start-0.5"
                  }`}
                />
              </button>
            </div>
          )}
        />

        <TextField
          label="نام نمایشی"
          icon={Smile}
          {...form.register("displayName")}
          error={form.formState.errors.displayName?.message}
        />

        <div className="flex flex-col gap-2 opacity-[0.55]">
          <TextField
            label="نام کاربری"
            icon={UserIcon}
            disabled
            value={user?.username ?? ""}
          />
          <p className="text-xs leading-[18px] text-[#78716C]">
            نام کاربری پس از ساخت حساب قابل تغییر نیست.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="bio"
              className="text-[13px] font-semibold leading-5 text-[#1C1917]"
            >
              بیو
            </label>
            <span className="text-xs leading-[18px] text-[#78716C]">
              {bioLength.toLocaleString("fa-IR")} از{" "}
              {(150).toLocaleString("fa-IR")}
            </span>
          </div>

          <textarea
            id="bio"
            maxLength={150}
            {...form.register("bio")}
            className="h-[104px] w-full resize-none rounded-xl border border-[#EBE9E4] bg-[#F8F7F4] px-[14px] py-3 text-sm leading-6 text-[#1C1917] outline-none focus-visible:ring-2 focus-visible:ring-[#D43A0C]"
          />

          {form.formState.errors.bio?.message && (
            <p role="alert" className="text-[11px] leading-5 text-error">
              {form.formState.errors.bio.message}
            </p>
          )}
        </div>

        <TextField
          label="لینک"
          icon={LinkIcon}
          type="text"
          dir="ltr"
          className="text-right"
          placeholder="collegegram.ir/name"
          {...form.register("website")}
          error={form.formState.errors.website?.message}
        />
      </div>

      {submitError && (
        <p role="alert" className="text-sm text-red-600">
          {submitError}
        </p>
      )}
      {/* footer */}
      <div className="flex shrink-0 items-center gap-2 border-t border-[#EBE9E4] px-5 pb-[max(28px,env(safe-area-inset-bottom))] pt-[14px] md:pb-4">
        <Button
          type="submit"
          variant="primary"
          className="!w-auto flex-1 px-6 md:min-w-[130px] md:flex-none"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting
            ? "در حال ذخیره..."
            : "ذخیرهٔ تغییرات"}{" "}
        </Button>

        <Dialog.Close asChild>
          <Button
            type="button"
            variant="outline"
            className="!w-auto min-w-[91px] px-6"
          >
            انصراف
          </Button>
        </Dialog.Close>
      </div>
    </form>
  );
}
