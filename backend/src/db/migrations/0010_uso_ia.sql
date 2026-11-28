CREATE TABLE "pacotes_perguntas" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"quantidade" integer NOT NULL,
	"preco_cents" integer NOT NULL,
	"comprado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"provider" text DEFAULT 'mock' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "uso_ia" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"ocorreu_em" timestamp with time zone DEFAULT now() NOT NULL,
	"fonte" text NOT NULL,
	"modelo" text NOT NULL,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"cache_write" integer DEFAULT 0 NOT NULL,
	"cache_read" integer DEFAULT 0 NOT NULL,
	"creditos" integer DEFAULT 0 NOT NULL,
	"ref_id" text
);
--> statement-breakpoint
ALTER TABLE "pacotes_perguntas" ADD CONSTRAINT "pacotes_perguntas_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uso_ia" ADD CONSTRAINT "uso_ia_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pacotes_perguntas_user_idx" ON "pacotes_perguntas" USING btree ("user_id","expira_em");--> statement-breakpoint
CREATE INDEX "uso_ia_user_ocorreu_idx" ON "uso_ia" USING btree ("user_id","ocorreu_em");