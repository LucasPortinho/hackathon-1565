CREATE TABLE "password_resets" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "onboarding_skipped_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "password_resets" ADD CONSTRAINT "password_resets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "password_resets_user_idx" ON "password_resets" USING btree ("user_id");--> statement-breakpoint
-- Dados reais: sem data simulada, sem Chaos Mode, Selic do dia em vez de uma taxa fixa global.
UPDATE "config" SET "value" = 'null'::jsonb WHERE "key" = 'setting.demoNow';--> statement-breakpoint
UPDATE "config" SET "value" = 'null'::jsonb WHERE "key" = 'setting.selicAnual';--> statement-breakpoint
DELETE FROM "config" WHERE "key" = 'setting.chaosCaso1';
