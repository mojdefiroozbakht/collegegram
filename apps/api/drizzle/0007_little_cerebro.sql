ALTER TABLE "stories" RENAME COLUMN "media_url" TO "image_url";--> statement-breakpoint
ALTER TABLE "stories" RENAME COLUMN "text" TO "caption";--> statement-breakpoint
ALTER TABLE "stories" ALTER COLUMN "expires_at" SET DEFAULT now() + interval '24 hours';--> statement-breakpoint
ALTER TABLE "stories" DROP COLUMN "media_type";--> statement-breakpoint
ALTER TABLE "stories" ADD CONSTRAINT "stories_expires_after_created" CHECK ("stories"."expires_at" > "stories"."created_at");--> statement-breakpoint
DROP TYPE "public"."story_media_type";