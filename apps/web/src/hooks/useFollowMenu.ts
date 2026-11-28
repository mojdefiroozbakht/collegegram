
import { useCallback, useState } from "react";
import {
  addCloseFriend,
  removeCloseFriend,
  unfollowUser,
  blockUser,
} from "../lib/users";
import { messageFor } from "../lib/errorMessages";

type MenuUser = {
  id: number;
  username: string;
  isCloseFriend: boolean;
};


type Props = {
  onSuccess?: () => void | Promise<void>;
  onUnfollowSuccess?: (userId: number) => void;
};

export function useFollowMenu({ onSuccess, onUnfollowSuccess }: Props = {}) {
  const [menuUser, setMenuUser] = useState<MenuUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // باز کردن منو برای یک کاربر
  const openMenu = useCallback((user: MenuUser) => {
    setError("");
    setMenuUser(user);
  }, []);

  // بستن منو
  const closeMenu = useCallback(() => {
    if (loading) return;
    setMenuUser(null);
    setError("");
  }, [loading]);

  // اجرای عملیات و مدیریت خطا و Loading
  const runAction = useCallback(
    async (action: () => Promise<unknown>) => {
      if (!menuUser || loading) return;

      setLoading(true);
      setError("");

      try {
        await action();

        setMenuUser(null);
        await onSuccess?.();
      } catch (err) {
        setError(messageFor(err));
      } finally {
        setLoading(false);
      }
    },
    [menuUser, loading, onSuccess],
  );

  // افزودن یا حذف از جمع صمیمی
  const toggleCloseFriend = useCallback(async () => {
    if (!menuUser) return;

    await runAction(() =>
      menuUser.isCloseFriend
        ? removeCloseFriend(menuUser.id)
        : addCloseFriend(menuUser.id),
    );
  }, [menuUser, runAction]);

  // لغو دنبال کردن
const unfollow = useCallback(async () => {
  if (!menuUser) return;

  await runAction(async () => {
    await unfollowUser(menuUser.id);
    onUnfollowSuccess?.(menuUser.id);
  });
}, [menuUser, runAction, onUnfollowSuccess]);

  // مسدود کردن
  const block = useCallback(async () => {
    if (!menuUser) return;

    await runAction(() => blockUser(menuUser.id));
  }, [menuUser, runAction]);

  return {
    menuUser,
    isOpen: menuUser !== null,
    loading,
    error,
    openMenu,
    closeMenu,
    toggleCloseFriend,
    unfollow,
    block,
  };
}
