CREATE TABLE "alertas_dispensados" (
	"user_id" text NOT NULL,
	"chave" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alertas_dispensados_user_id_chave_pk" PRIMARY KEY("user_id","chave")
);
--> statement-breakpoint
CREATE TABLE "das_pagamentos" (
	"user_id" text NOT NULL,
	"competencia" text NOT NULL,
	"pago_em" text NOT NULL,
	"valor" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "das_pagamentos_user_id_competencia_pk" PRIMARY KEY("user_id","competencia")
);
--> statement-breakpoint
ALTER TABLE "alertas_dispensados" ADD CONSTRAINT "alertas_dispensados_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "das_pagamentos" ADD CONSTRAINT "das_pagamentos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;