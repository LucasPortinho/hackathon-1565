ALTER TABLE "runs" ADD COLUMN "input_kind" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "input_hash" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "conversation_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "privacy_accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "privacy_version" text;--> statement-breakpoint
CREATE INDEX "runs_user_hash_idx" ON "runs" USING btree ("user_id","input_hash");