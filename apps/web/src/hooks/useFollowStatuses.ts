import { useCallback, useState } from 'react';
import { useToast } from '../components/ui/Toast';
import { messageFor } from '../lib/errorMessages';
import { requestFollow, unfollowUser } from '../lib/users';
import type { FollowStatus } from '../types/social';


export function useFollowStatuses() {
  const { showToast } = useToast();
  const [overrides, setOverrides] = useState<Record<number, FollowStatus>>({});
  const [busyIds, setBusyIds] = useState<number[]>([]);

  const withStatus = useCallback(
    <T extends { id: number; following: FollowStatus }>(users: T[]): T[] =>
      users.map((user) => ({ ...user, following: overrides[user.id] ?? user.following })),
    [overrides],
  );

  const isBusy = useCallback((id: number) => busyIds.includes(id), [busyIds]);

  const follow = useCallback(
    async (userId: number) => {
      setBusyIds((ids) => [...ids, userId]);
      try {
        const result = await requestFollow(userId);
        const status: FollowStatus = result.follow?.status === 'PENDING' ? 'REQUESTED' : 'FOLLOWING';
        setOverrides((current) => ({ ...current, [userId]: status }));
        showToast(status === 'FOLLOWING' ? 'حالا این حساب را دنبال می‌کنی.' : 'درخواست دنبال‌کردن فرستاده شد.');
      } catch (error) {
        showToast(messageFor(error));
      } finally {
        setBusyIds((ids) => ids.filter((id) => id !== userId));
      }
    },
    [showToast],
  );

  const unfollow = useCallback(
    async (userId: number) => {
      setBusyIds((ids) => [...ids, userId]);
      try {
        await unfollowUser(userId);
        setOverrides((current) => ({ ...current, [userId]: 'NONE' }));
      } catch (error) {
        showToast(messageFor(error));
      } finally {
        setBusyIds((ids) => ids.filter((id) => id !== userId));
      }
    },
    [showToast],
  );

  const setStatus = useCallback(
  (userId: number, status: FollowStatus) => {
    setOverrides((prev) => ({
      ...prev,
      [userId]: status,
    }));
  },
  [],
);

  return { withStatus, isBusy, follow, unfollow, setStatus };
}
