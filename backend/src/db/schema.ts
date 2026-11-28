// Schema Drizzle (PostgreSQL / Neon). Valores monetários em centavos (integer).
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import type { MeiProfile, RunStatus, AuditEvent, AgentRunResponse } from "../contracts/index.js";

/** Um perfil de MEI por conta: o id é o id do usuário. */
export const profile = pgTable("profile", {
  id: text("id").primaryKey(),
  data: jsonb("data").$type<MeiProfile>().notNull(),
});

export const notas = pgTable("notas", {
  id: text("id").primaryKey(),
  /** Dono da nota. Linhas antigas sem dono são atribuídas à conta da demonstração pelo seed. */
  userId: text("user_id"),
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
}, (t) => [index("notas_user_idx").on(t.userId)]);

export const despesas = pgTable("despesas", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  runId: text("run_id"),
  data: text("data").notNull(),
  fornecedorNome: text("fornecedor_nome").notNull(),
  fornecedorDoc: text("fornecedor_doc"),
  descricao: text("descricao").notNull(),
  valor: integer("valor").notNull(),
}, (t) => [index("despesas_user_idx").on(t.userId)]);

export const runs = pgTable("runs", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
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
  /** Tipo do que foi analisado: text, image, pdf ou xml. O arquivo em si não é guardado. */
  inputKind: text("input_kind"),
  /** SHA-256 do arquivo (ou "chave:<chave de acesso>" no XML): o mesmo documento duas vezes vira aviso de duplicata. */
  inputHash: text("input_hash"),
  /** Conversa em que o documento foi enviado: apagar a conversa apaga as análises não confirmadas dela. */
  conversationId: text("conversation_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("runs_user_idx").on(t.userId, t.createdAt), index("runs_user_hash_idx").on(t.userId, t.inputHash)]);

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

// ───── Contas, sessões e conversas ─────

/** Quem usa o app. A senha fica só como hash scrypt ("scrypt$N$r$p$sal$hash"). */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  nome: text("nome").notNull(),
  passwordHash: text("password_hash").notNull(),
  /** Aceite do aviso de privacidade (LGPD): quando e qual versão do texto. */
  privacyAcceptedAt: timestamp("privacy_accepted_at", { withTimezone: true }),
  privacyVersion: text("privacy_version"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Sessão de login. O cookie leva o token; aqui fica só o SHA-256 dele. */
export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const conversations = pgTable("conversations", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("conversations_user_idx").on(t.userId, t.updatedAt)]);

/** Mensagem de uma conversa. A do assistente guarda a resposta inteira (ChatResponse) em "data". */
export const messages = pgTable("messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").$type<"user" | "assistant">().notNull(),
  text: text("text").notNull(),
  data: jsonb("data"),
  /** Confirmações da pessoa por runId: "done" ou "skipped". */
  decided: jsonb("decided").$type<Record<string, "done" | "skipped">>().notNull().default({}),
  hasAttachment: boolean("has_attachment").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)]);

/** DAS pago, por competência ("2026-10"). Marcado pela pessoa (ou pelo comprovante que ela confirmou). */
export const dasPagamentos = pgTable("das_pagamentos", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  competencia: text("competencia").notNull(),
  pagoEm: text("pago_em").notNull(),
  valor: integer("valor"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.competencia] })]);

/** Alerta que a pessoa dispensou ("já sei"). A chave inclui o período, então o alerta volta no período seguinte. */
export const alertasDispensados = pgTable("alertas_dispensados", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  chave: text("chave").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.chave] })]);

/** Chamadas por conta e por dia às rotas que gastam a chave da Anthropic. No banco: vale entre instâncias. */
export const usoDiario = pgTable("uso_diario", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  dia: text("dia").notNull(),
  chamadas: integer("chamadas").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.userId, t.dia] })]);

export const schema = { profile, notas, despesas, runs, config, cnaeRules, restrictedTerms, legalBasis, users, sessions, conversations, messages, dasPagamentos, alertasDispensados, usoDiario };
