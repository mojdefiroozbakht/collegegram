UPDATE "posts"
SET "public_id" = substr(
  md5(random()::text || clock_timestamp()::text || "id"::text),
  1,
  21
)
WHERE "public_id" IS NULL;
--> statement-breakpoint

ALTER TABLE "posts" ALTER COLUMN "public_id" SET NOT NULL;