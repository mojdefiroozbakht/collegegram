import { db } from "../db/index.js";
import { findById } from "../repositories/userRepository.js";
import { AppError } from "../middleware/errors.js";
import {
  findFollow,
  createFollow,
  deleteFollow,
} from "../repositories/followRepository.js";
import { findBlock } from "../repositories/blockRepository.js";
import {
  createNotification,
  deleteFollowRequestNotification,
} from "../repositories/notificationRepository.js";

export async function followUser(followerId: number, followingId: number) {
  // کاربر نمی‌تواند خودش را فالو کند
  if (followerId === followingId) {
    throw new AppError(
      400,
      "CANNOT_FOLLOW_SELF",
      "نمی‌توانی خودت را فالو کنی.",
    );
  }

  // بررسی وجود کاربر درخواست‌دهنده
  const follower = await findById(followerId);

  if (!follower) {
    throw new AppError(
      404,
      "FOLLOWER_NOT_FOUND",
      "کاربر درخواست‌دهنده پیدا نشد.",
    );
  }

  // بررسی وجود کاربری که قرار است فالو شود
  const following = await findById(followingId);

  if (!following) {
    throw new AppError(
      404,
      "USER_NOT_FOUND",
      "کاربر موردنظر برای فالو پیدا نشد.",
    );
  }

  // بررسی وجود بلاک در هر دو جهت
  const blockByFollower = await findBlock(followerId, followingId);

  const blockByFollowing = await findBlock(followingId, followerId);

  if (blockByFollower || blockByFollowing) {
    throw new AppError(
      403,
      "FOLLOW_BLOCKED",
      "به دلیل وجود رابطه بلاک، امکان فالو کردن این کاربر وجود ندارد.",
    );
  }

  // بررسی اینکه رابطه فالو از قبل وجود نداشته باشد
  const existingFollow = await findFollow(followerId, followingId);

  if (existingFollow) {
    return {
      message: "Follow relationship already exists",
      follow: existingFollow,
    };
  }

  // تعیین وضعیت رابطه براساس خصوصی یا عمومی بودن حساب مقصد
  const status = following.isPrivate ? "PENDING" : "ACCEPTED";

  // ایجاد رابطه فالو در دیتابیس
 const result = await db.transaction(async (tx) => {
  const follow = await createFollow(
    followerId,
    followingId,
    status,
    tx,
  );

  if (!follow) {
    return null;
  }

  await createNotification(
    {
      recipientId: followingId,
      actorId: followerId,
      type: status === "PENDING" ? "FOLLOW_REQUEST" : "NEW_FOLLOWER",
    },
    tx,
  );

  return follow;
});

if (!result) {
  return {
    message: "Follow relationship already exists",
    follow: await findFollow(followerId, followingId),
  };
}

return {
  message:
    status === "PENDING"
      ? "Follow request sent"
      : "User followed successfully",
  follow: result,
};
}

export async function unfollowUser(
  followerId: number,
  followingId: number,
) {
  // کاربر نمی‌تواند خودش را آنفالو کند
  if (followerId === followingId) {
    throw new AppError(
      400,
      "CANNOT_UNFOLLOW_SELF",
      "نمی‌توانی خودت را آنفالو کنی.",
    );
  }

  const result = await db.transaction(async (tx) => {
    // ابتدا رابطه Follow را پیدا می‌کنیم
    const existingFollow = await findFollow(
      followerId,
      followingId,
      tx,
    );

    if (!existingFollow) {
      return false;
    }

    // اگر درخواست هنوز Pending باشد، اعلان درخواست را هم حذف می‌کنیم
    if (existingFollow.status === "PENDING") {
      await deleteFollowRequestNotification(
        followingId,
        followerId,
        tx,
      );
    }

    // حذف رابطه Follow
    return deleteFollow(followerId, followingId, tx);
  });

  return {
    message: result
      ? "User unfollowed successfully"
      : "Follow relationship does not exist",
    deleted: result,
  };
}