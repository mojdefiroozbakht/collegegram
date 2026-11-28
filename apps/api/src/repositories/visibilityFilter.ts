import { and, eq, or, sql, type SQL } from 'drizzle-orm';
import { blocks, closeFriends, follows, posts, users } from '../db/schema.js';

/**
 * شرط مشترک «این کاربر اجازه دیدن این پست را دارد».
 * همه‌ی کوئری‌های کاوش (گرید، هشتگ، پیشنهاد هشتگ) باید فقط از همین استفاده کنند.
 *
 * کوئری‌ای که این را می‌گیرد باید `posts` را با `users` (مالک پست) join کرده باشد.
 *
 * قانون دقیقاً همان accessService.computePostAccess است:
 *  - پست خودم نباشد (کاوش پست‌های خودِ کاربر را نشان نمی‌دهد)
 *  - مالک ACTIVE باشد
 *  - بین ما بلاک (دوطرفه) نباشد
 *  - مالک پابلیک باشد، یا من فالوِ ACCEPTED او باشم
 *  - پست close-friends نباشد، یا من در لیست دوستان صمیمی مالک باشم
 *
 * دو نسخه از یک قانون (اینجا و accessService) نگهداری می‌شود.
 * TODO: تست مقایسه‌ای روی دیتابیس واقعی بین این فیلتر و computePostAccess
 *       (در پروژه فعلاً تست دیتابیس‌محور نیست، پس ننوشتم).
 *
 * از sql`` خام استفاده شده تا ستون‌های سطح بیرونی (posts.userId) در
 * زیرکوئری‌ها با نام جدول کامل بیایند.
 */
export function visiblePostsFilter(viewerId: number): SQL {
  const filter = and(sql`${posts.userId} <> ${viewerId}`, ...accessRules(viewerId));

  return filter!;
}

/**
 * مثل visiblePostsFilter، اما پست‌های خودِ کاربر را هم شامل می‌شود
 * (برای کارت پستِ داخل چت که فرستنده ممکن است خودم باشم).
 */
export function viewablePostsFilter(viewerId: number): SQL {
  const filter = or(eq(posts.userId, viewerId), and(...accessRules(viewerId)));

  return filter!;
}

function accessRules(viewerId: number): SQL[] {
  return [
    eq(users.status, 'ACTIVE'),
    sql`not exists (
      select 1 from ${blocks}
      where (${blocks.blockerId} = ${posts.userId} and ${blocks.blockedId} = ${viewerId})
         or (${blocks.blockerId} = ${viewerId} and ${blocks.blockedId} = ${posts.userId})
    )`,
    sql`(${users.isPrivate} = false or exists (
      select 1 from ${follows}
      where ${follows.followerId} = ${viewerId}
        and ${follows.followingId} = ${posts.userId}
        and ${follows.status} = 'ACCEPTED'
    ))`,
    sql`(${posts.closeFriendsOnly} = false or exists (
      select 1 from ${closeFriends}
      where ${closeFriends.userId} = ${posts.userId}
        and ${closeFriends.friendId} = ${viewerId}
    ))`,
  ];
}
