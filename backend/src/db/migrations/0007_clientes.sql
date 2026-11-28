CREATE TABLE "clientes" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"nome" text NOT NULL,
	"documento" text,
	"tipo" text NOT NULL,
	"telefone" text,
	"email" text,
	"observacao" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clientes_user_idx" ON "clientes" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_user_doc_uq" ON "clientes" USING btree ("user_id","documento") WHERE "clientes"."documento" is not null;