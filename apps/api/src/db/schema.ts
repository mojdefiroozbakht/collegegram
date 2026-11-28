import {
  pgTable,
  pgEnum,
  integer,
  text,
  timestamp,
  index,
  boolean,
   varchar,
  primaryKey,
  unique,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

export const userStatus = pgEnum("user_status", ["PENDING", "ACTIVE"]);

export const codePurpose = pgEnum("code_purpose", [
  "REGISTER_VERIFY",
  "LOGIN_OTP",
  "PASSWORD_RESET",
]);

export const followStatus = pgEnum("follow_status", ["PENDING", "ACCEPTED"]);

export const notificationType = pgEnum("notification_type", [
  "FOLLOW_REQUEST",
  "FOLLOW_ACCEPTED",
  "NEW_FOLLOWER",
  "POST_LIKE",
  "NEW_COMMENT",
  "COMMENT_LIKE",
  "COMMENT_REPLY",
]);

export const searchHistoryKind = pgEnum("search_history_kind", ["QUERY", "USER", "TAG"]);

export const messageType = pgEnum("message_type", [
  "TEXT",
  "IMAGE",
  "POST",
  "STORY_REPLY",
]);

export const users = pgTable("users", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  email: text("email").notNull().unique(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  status: userStatus("status").notNull().default("PENDING"),
  tokenVersion: integer("token_version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  isPrivate: boolean("is_private").notNull().default(false),
  displayName: text("display_name"),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  website: text("website"),
});

export const oneTimeCodes = pgTable(
  "one_time_codes",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: codePurpose("purpose").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("one_time_codes_user_purpose_idx").on(t.userId, t.purpose)],
);

export const posts = pgTable(
  "posts",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    publicId: varchar("public_id", { length: 21 }).notNull().unique(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    caption: text("caption"),
    closeFriendsOnly: boolean("close_friends_only").notNull().default(false),
    commentsDisabled: boolean("comments_disabled").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("posts_user_created_idx").on(t.userId, t.createdAt)],
);


export const stories = pgTable(
  "stories",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    imageUrl: text("image_url").notNull(),

    caption: text("caption"),

    closeFriendsOnly: boolean("close_friends_only")
      .notNull()
      .default(false),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),

    expiresAt: timestamp("expires_at", { withTimezone: true })
      .notNull()
      .default(sql`now() + interval '24 hours'`),
  },
  (t) => [
    index("stories_user_expires_idx").on(t.userId, t.expiresAt),
    index("stories_expires_idx").on(t.expiresAt),
    index("stories_user_created_idx").on(t.userId, t.createdAt),
    check("stories_expires_after_created", sql`${t.expiresAt} > ${t.createdAt}`),
  ],
);


export const storyViews = pgTable(
  "story_views",
  {
    storyId: integer("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),

    viewerId: integer("viewer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    viewedAt: timestamp("viewed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.storyId, t.viewerId] }),
    index("story_views_viewer_idx").on(t.viewerId),
    index("story_views_story_viewed_idx").on(t.storyId, t.viewedAt),
  ],
);


export const comments = pgTable(
  "comments",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),

    postId: integer("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    parentCommentId: integer("parent_comment_id").references(
      (): AnyPgColumn => comments.id,
      { onDelete: "cascade" },
    ),

    content: text("content").notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("comments_post_created_idx").on(t.postId, t.createdAt),
    index("comments_parent_comment_idx").on(t.parentCommentId),
  ],
);

export const postLikes = pgTable(
  "post_likes",
  {
    postId: integer("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.userId] }),
    index("post_likes_user_idx").on(t.userId),
  ],
);

export const commentLikes = pgTable(
  "comment_likes",
  {
    commentId: integer("comment_id")
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.commentId, t.userId] }),
    index("comment_likes_user_idx").on(t.userId),
  ],
);
export const postMedia = pgTable(
  "post_media",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    postId: integer("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    url: text("url").notNull(),
  },
  (t) => [
    unique("post_media_post_position_unique").on(t.postId, t.position),
    check("post_media_position_non_negative", sql`${t.position} >= 0`),
  ],
);


export const savedPosts = pgTable(
  "saved_posts",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    postId: integer("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.postId] }),
    index("saved_posts_user_created_idx").on(t.userId, t.createdAt),
    index("saved_posts_post_idx").on(t.postId),
  ],
);


export const tags = pgTable("tags", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull().unique(),
});

export const postTags = pgTable(
  "post_tags",
  {
    postId: integer("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.tagId] }),
    index("post_tags_tag_idx").on(t.tagId),
  ],
);

export const follows = pgTable(
  "follows",
  {
    followerId: integer("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: integer("following_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: followStatus("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.followingId] }),
    index("follows_following_status_idx").on(t.followingId, t.status),
    check("follows_no_self_follow", sql`${t.followerId} <> ${t.followingId}`),
  ],
);

export const blocks = pgTable(
  "blocks",
  {
    blockerId: integer("blocker_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: integer("blocked_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.blockerId, t.blockedId] }),
    index("blocks_blocked_idx").on(t.blockedId),
    check("blocks_no_self_block", sql`${t.blockerId} <> ${t.blockedId}`),
  ],
);

export const closeFriends = pgTable(
  "close_friends",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    friendId: integer("friend_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.friendId] }),
    index("close_friends_friend_idx").on(t.friendId),
    check("close_friends_no_self", sql`${t.userId} <> ${t.friendId}`),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    recipientId: integer("recipient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: integer("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: integer("post_id").references(() => posts.id, {
      onDelete: "cascade",
    }),

    commentId: integer("comment_id").references(() => comments.id, {
      onDelete: "cascade",
    }),
    replyCommentId: integer("reply_comment_id").references(() => comments.id, {
      onDelete: "cascade",
    }),
    type: notificationType("type").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    dismissedAt: timestamp("dismissed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("notifications_recipient_created_idx").on(t.recipientId, t.createdAt),
    index("notifications_recipient_type_created_idx").on(
      t.recipientId,
      t.type,
      t.createdAt,
    ),

    check(
      "notifications_follow_no_content",
      sql`
    ${t.type}::text NOT IN ('FOLLOW_REQUEST', 'FOLLOW_ACCEPTED', 'NEW_FOLLOWER')
    OR (
      ${t.postId} IS NULL
      AND ${t.commentId} IS NULL
      AND ${t.replyCommentId} IS NULL
    )
  `,
    ),
    check("notifications_no_self", sql`${t.recipientId} <> ${t.actorId}`),
    check(
      "notifications_post_like_fields",
      sql`
    ${t.type}::text <> 'POST_LIKE'
    OR (
      ${t.postId} IS NOT NULL
      AND ${t.commentId} IS NULL
      AND ${t.replyCommentId} IS NULL
    )
  `,
    ),
    check(
      "notifications_new_comment_fields",
      sql`
    ${t.type}::text <> 'NEW_COMMENT'
    OR (
      ${t.postId} IS NOT NULL
      AND ${t.commentId} IS NOT NULL
      AND ${t.replyCommentId} IS NULL
    )
  `,
    ),

    check(
      "notifications_comment_like_fields",
      sql`
    ${t.type}::text <> 'COMMENT_LIKE'
    OR (
      ${t.postId} IS NOT NULL
      AND ${t.commentId} IS NOT NULL
      AND ${t.replyCommentId} IS NULL
    )
  `,
    ),

    check(
      "notifications_comment_reply_fields",
      sql`
    ${t.type}::text <> 'COMMENT_REPLY'
    OR (
      ${t.postId} IS NOT NULL
      AND ${t.commentId} IS NOT NULL
      AND ${t.replyCommentId} IS NOT NULL
    )
  `,
    ),
  ],
);

export const searchHistory = pgTable(
  "search_history",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: searchHistoryKind("kind").notNull(),
    key: text("key").notNull(),
    value: text("value"),
    targetUserId: integer("target_user_id").references(() => users.id, { onDelete: "cascade" }),
    usedAt: timestamp("used_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("search_history_user_key_unique").on(t.userId, t.key),
    index("search_history_user_used_idx").on(t.userId, t.usedAt),
    check(
      "search_history_shape",
      sql`(${t.kind} = 'USER' and ${t.targetUserId} is not null and ${t.value} is null)
        or (${t.kind} <> 'USER' and ${t.targetUserId} is null and ${t.value} is not null)`,
    ),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    // گفتگوی مستقیم: جفت همیشه به‌صورت (شناسه‌ی کوچک‌تر، بزرگ‌تر) ذخیره می‌شود تا هر دو نفر فقط یک ردیف داشته باشند.
    userLowId: integer("user_low_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userHighId: integer("user_high_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // «همه‌ی پیام‌ها تا این شناسه خوانده شده‌اند» برای هر طرف. عمداً FK نیست (watermark است نه ارجاع)؛ ۰ یعنی هیچ‌کدام.
    lowReadUpToId: integer("low_read_up_to_id").notNull().default(0),
    highReadUpToId: integer("high_read_up_to_id").notNull().default(0),
    // تا اولین پیام null است؛ گفتگوی بدون پیام در صندوق نمایش داده نمی‌شود.
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("conversations_pair_unique").on(t.userLowId, t.userHighId),
    index("conversations_high_idx").on(t.userHighId),
    check("conversations_ordered_pair", sql`${t.userLowId} < ${t.userHighId}`),
    check(
      "conversations_read_non_negative",
      sql`${t.lowReadUpToId} >= 0 AND ${t.highReadUpToId} >= 0`,
    ),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: integer("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: messageType("type").notNull().default("TEXT"),
    body: text("body"),
    imageUrl: text("image_url"),
    // با حذف پست یا انقضای استوری، پیام می‌ماند و فقط ارجاع null می‌شود.
    postId: integer("post_id").references(() => posts.id, {
      onDelete: "set null",
    }),
    storyId: integer("story_id").references(() => stories.id, {
      onDelete: "set null",
    }),
    replyToMessageId: integer("reply_to_message_id").references(
      (): AnyPgColumn => messages.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("messages_conversation_idx").on(t.conversationId, t.id),
    index("messages_post_idx")
      .on(t.postId)
      .where(sql`${t.postId} IS NOT NULL`),
    index("messages_story_idx")
      .on(t.storyId)
      .where(sql`${t.storyId} IS NOT NULL`),
    index("messages_reply_to_idx")
      .on(t.replyToMessageId)
      .where(sql`${t.replyToMessageId} IS NOT NULL`),
    check(
      "messages_body_length",
      sql`${t.body} IS NULL OR char_length(${t.body}) BETWEEN 1 AND 2000`,
    ),
    check(
      "messages_content_shape",
      sql`(
        (${t.type} = 'TEXT' AND ${t.body} IS NOT NULL AND ${t.imageUrl} IS NULL AND ${t.postId} IS NULL AND ${t.storyId} IS NULL)
        OR (${t.type} = 'IMAGE' AND ${t.imageUrl} IS NOT NULL AND ${t.postId} IS NULL AND ${t.storyId} IS NULL)
        OR (${t.type} = 'POST' AND ${t.imageUrl} IS NULL AND ${t.storyId} IS NULL)
        OR (${t.type} = 'STORY_REPLY' AND ${t.body} IS NOT NULL AND ${t.imageUrl} IS NULL AND ${t.postId} IS NULL)
      )`,
    ),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type OneTimeCode = typeof oneTimeCodes.$inferSelect;
export type NewOneTimeCode = typeof oneTimeCodes.$inferInsert;

export type CodePurpose = (typeof codePurpose.enumValues)[number];

export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;

export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;

export type PostTag = typeof postTags.$inferSelect;
export type NewPostTag = typeof postTags.$inferInsert;

export type PostMedia = typeof postMedia.$inferSelect;
export type NewPostMedia = typeof postMedia.$inferInsert;

export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;

export type Follow = typeof follows.$inferSelect;
export type NewFollow = typeof follows.$inferInsert;

export type Block = typeof blocks.$inferSelect;
export type NewBlock = typeof blocks.$inferInsert;

export type CloseFriend = typeof closeFriends.$inferSelect;
export type NewCloseFriend = typeof closeFriends.$inferInsert;

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

export type NotificationType = (typeof notificationType.enumValues)[number];

export type FollowStatus = (typeof followStatus.enumValues)[number];

export type PostLike = typeof postLikes.$inferSelect;
export type NewPostLike = typeof postLikes.$inferInsert;

export type CommentLike = typeof commentLikes.$inferSelect;
export type NewCommentLike = typeof commentLikes.$inferInsert;

export type SavedPost = typeof savedPosts.$inferSelect;
export type NewSavedPost = typeof savedPosts.$inferInsert;


export type Story = typeof stories.$inferSelect;
export type NewStory = typeof stories.$inferInsert;

export type StoryView = typeof storyViews.$inferSelect;
export type NewStoryView = typeof storyViews.$inferInsert;

export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;

export type MessageType = (typeof messageType.enumValues)[number];