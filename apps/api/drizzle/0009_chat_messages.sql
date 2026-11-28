CREATE TYPE "public"."message_type" AS ENUM('TEXT', 'IMAGE', 'POST', 'STORY_REPLY');--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "conversations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_low_id" integer NOT NULL,
	"user_high_id" integer NOT NULL,
	"low_read_up_to_id" integer DEFAULT 0 NOT NULL,
	"high_read_up_to_id" integer DEFAULT 0 NOT NULL,
	"last_message_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversations_pair_unique" UNIQUE("user_low_id","user_high_id"),
	CONSTRAINT "conversations_ordered_pair" CHECK ("conversations"."user_low_id" < "conversations"."user_high_id"),
	CONSTRAINT "conversations_read_non_negative" CHECK ("conversations"."low_read_up_to_id" >= 0 AND "conversations"."high_read_up_to_id" >= 0)
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "messages_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"conversation_id" integer NOT NULL,
	"sender_id" integer NOT NULL,
	"type" "message_type" DEFAULT 'TEXT' NOT NULL,
	"body" text,
	"image_url" text,
	"post_id" integer,
	"story_id" integer,
	"reply_to_message_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messages_body_length" CHECK ("messages"."body" IS NULL OR char_length("messages"."body") BETWEEN 1 AND 2000),
	CONSTRAINT "messages_content_shape" CHECK ((
        ("messages"."type" = 'TEXT' AND "messages"."body" IS NOT NULL AND "messages"."image_url" IS NULL AND "messages"."post_id" IS NULL AND "messages"."story_id" IS NULL)
        OR ("messages"."type" = 'IMAGE' AND "messages"."image_url" IS NOT NULL AND "messages"."post_id" IS NULL AND "messages"."story_id" IS NULL)
        OR ("messages"."type" = 'POST' AND "messages"."image_url" IS NULL AND "messages"."story_id" IS NULL)
        OR ("messages"."type" = 'STORY_REPLY' AND "messages"."body" IS NOT NULL AND "messages"."image_url" IS NULL AND "messages"."post_id" IS NULL)
      ))
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_low_id_users_id_fk" FOREIGN KEY ("user_low_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_high_id_users_id_fk" FOREIGN KEY ("user_high_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_reply_to_message_id_messages_id_fk" FOREIGN KEY ("reply_to_message_id") REFERENCES "public"."messages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversations_high_idx" ON "conversations" USING btree ("user_high_id");--> statement-breakpoint
CREATE INDEX "messages_conversation_idx" ON "messages" USING btree ("conversation_id","id");--> statement-breakpoint
CREATE INDEX "messages_post_idx" ON "messages" USING btree ("post_id") WHERE "messages"."post_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "messages_story_idx" ON "messages" USING btree ("story_id") WHERE "messages"."story_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "messages_reply_to_idx" ON "messages" USING btree ("reply_to_message_id") WHERE "messages"."reply_to_message_id" IS NOT NULL;