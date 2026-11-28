ALTER TABLE "anexos" DROP CONSTRAINT "anexos_conversation_id_conversations_id_fk";
--> statement-breakpoint
ALTER TABLE "anexos" ALTER COLUMN "conversation_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "anexos" ADD COLUMN "salvo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "anexos" ADD COLUMN "titulo" text;--> statement-breakpoint
ALTER TABLE "anexos" ADD COLUMN "categoria" text;--> statement-breakpoint
ALTER TABLE "anexos" ADD COLUMN "observacao" text;--> statement-breakpoint
ALTER TABLE "anexos" ADD COLUMN "origem" text DEFAULT 'chat' NOT NULL;--> statement-breakpoint
ALTER TABLE "anexos" ADD CONSTRAINT "anexos_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "anexos_user_salvo_idx" ON "anexos" USING btree ("user_id","salvo");--> statement-breakpoint
CREATE INDEX "anexos_user_categoria_idx" ON "anexos" USING btree ("user_id","categoria");