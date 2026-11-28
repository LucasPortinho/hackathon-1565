CREATE TABLE "cnae_rules" (
	"cnae" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"ocupacao" text NOT NULL,
	"item_lc116" text,
	"descricao_servico" text,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "config" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "despesas" (
	"id" text PRIMARY KEY NOT NULL,
	"run_id" text,
	"data" text NOT NULL,
	"fornecedor_nome" text NOT NULL,
	"fornecedor_doc" text,
	"descricao" text NOT NULL,
	"valor" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_basis" (
	"id" text PRIMARY KEY NOT NULL,
	"citacao" text NOT NULL,
	"texto" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notas" (
	"id" text PRIMARY KEY NOT NULL,
	"run_id" text,
	"data_emissao" text NOT NULL,
	"tomador_nome" text NOT NULL,
	"tomador_doc" text,
	"tomador_tipo" text NOT NULL,
	"descricao" text NOT NULL,
	"valor" integer NOT NULL,
	"cnae" text NOT NULL,
	"vencimento" text NOT NULL,
	"pago" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profile" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "restricted_terms" (
	"term" text PRIMARY KEY NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "runs" (
	"id" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"caso" text,
	"mode" text NOT NULL,
	"scenario_id" text,
	"fallback_reason" text,
	"error_message" text,
	"rules_hash" text NOT NULL,
	"deliverable" jsonb,
	"ledger_delta" jsonb,
	"trace" jsonb NOT NULL,
	"metrics" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
