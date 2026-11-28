ALTER TABLE "despesas" ADD COLUMN "user_id" text;--> statement-breakpoint
ALTER TABLE "notas" ADD COLUMN "user_id" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "user_id" text;--> statement-breakpoint
CREATE INDEX "despesas_user_idx" ON "despesas" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "notas_user_idx" ON "notas" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "runs_user_idx" ON "runs" USING btree ("user_id","created_at");