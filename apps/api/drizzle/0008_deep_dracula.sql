CREATE TYPE "public"."search_history_kind" AS ENUM('QUERY', 'USER', 'TAG');--> statement-breakpoint
CREATE TABLE "search_history" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "search_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"kind" "search_history_kind" NOT NULL,
	"key" text NOT NULL,
	"value" text,
	"target_user_id" integer,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "search_history_user_key_unique" UNIQUE("user_id","key"),
	CONSTRAINT "search_history_shape" CHECK (("search_history"."kind" = 'USER' and "search_history"."target_user_id" is not null and "search_history"."value" is null)
        or ("search_history"."kind" <> 'USER' and "search_history"."target_user_id" is null and "search_history"."value" is not null))
);
--> statement-breakpoint
ALTER TABLE "search_history" ADD CONSTRAINT "search_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_history" ADD CONSTRAINT "search_history_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "search_history_user_used_idx" ON "search_history" USING btree ("user_id","used_at");