CREATE TABLE "uso_diario" (
	"user_id" text NOT NULL,
	"dia" text NOT NULL,
	"chamadas" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "uso_diario_user_id_dia_pk" PRIMARY KEY("user_id","dia")
);
--> statement-breakpoint
ALTER TABLE "uso_diario" ADD CONSTRAINT "uso_diario_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;