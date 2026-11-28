// Schema Drizzle (PostgreSQL / Neon). Valores monetários em centavos (integer).
import { boolean, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { MeiProfile, RunStatus, AuditEvent, AgentRunResponse } from "../contracts/index.js";

export const profile = pgTable("profile", {
  id: text("id").primaryKey(),
  data: jsonb("data").$type<MeiProfile>().notNull(),
});

export const notas = pgTable("notas", {
  id: text("id").primaryKey(),
  runId: text("run_id"),
  dataEmissao: text("data_emissao").notNull(),
  tomadorNome: text("tomador_nome").notNull(),
  tomadorDoc: text("tomador_doc"),
  tomadorTipo: text("tomador_tipo").$type<"PF" | "PJ" | "DESCONHECIDO">().notNull(),
  descricao: text("descricao").notNull(),
  valor: integer("valor").notNull(),
  cnae: text("cnae").notNull(),
  vencimento: text("vencimento").notNull(),
  pago: boolean("pago").notNull().default(false),
});

export const despesas = pgTable("despesas", {
  id: text("id").primaryKey(),
  runId: text("run_id"),
  data: text("data").notNull(),
  fornecedorNome: text("fornecedor_nome").notNull(),
  fornecedorDoc: text("fornecedor_doc"),
  descricao: text("descricao").notNull(),
  valor: integer("valor").notNull(),
});

export const runs = pgTable("runs", {
  id: text("id").primaryKey(),
  status: text("status").$type<RunStatus>().notNull(),
  caso: text("caso"),
  mode: text("mode").$type<"live" | "replay">().notNull(),
  scenarioId: text("scenario_id"),
  fallbackReason: text("fallback_reason"),
  errorMessage: text("error_message"),
  rulesHash: text("rules_hash").notNull(),
  deliverable: jsonb("deliverable").$type<AgentRunResponse["deliverable"]>(),
  ledgerDelta: jsonb("ledger_delta").$type<AgentRunResponse["ledgerDelta"]>(),
  trace: jsonb("trace").$type<AuditEvent[]>().notNull(),
  metrics: jsonb("metrics").$type<AgentRunResponse["metrics"]>().notNull(),
  /** Quando a pessoa confirmou o registro no ledger. null = nada foi registrado. */
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Chave/valor editável: parâmetros ("param.*"), configurações ("setting.*") e prompts ("prompt.*"). */
export const config = pgTable("config", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  description: text("description"),
});

export const cnaeRules = pgTable("cnae_rules", {
  cnae: text("cnae").primaryKey(),
  kind: text("kind").$type<"PERMITIDO" | "VEDADO">().notNull(),
  ocupacao: text("ocupacao").notNull(),
  itemLc116: text("item_lc116"),
  descricaoServico: text("descricao_servico"),
  active: boolean("active").notNull().default(true),
});

export const restrictedTerms = pgTable("restricted_terms", {
  term: text("term").primaryKey(),
  active: boolean("active").notNull().default(true),
});

export const legalBasis = pgTable("legal_basis", {
  id: text("id").primaryKey(),
  citacao: text("citacao").notNull(),
  texto: text("texto").notNull(),
  active: boolean("active").notNull().default(true),
});

export const schema = { profile, notas, despesas, runs, config, cnaeRules, restrictedTerms, legalBasis };
