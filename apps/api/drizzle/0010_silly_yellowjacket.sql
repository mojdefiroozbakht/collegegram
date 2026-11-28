ALTER TABLE "posts" ADD COLUMN "public_id" varchar(21);--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_public_id_unique" UNIQUE("public_id");