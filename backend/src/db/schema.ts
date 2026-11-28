// Schema Drizzle (PostgreSQL / Neon). Valores monetários em centavos (integer).
import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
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
  /** A pessoa pulou o passo do CNPJ: não volta para as boas-vindas; preenche o perfil em Conta depois. */
  onboardingSkippedAt: timestamp("onboarding_skipped_at", { withTimezone: true }),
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

/**
 * Cliente cadastrado pela pessoa (ou pelo chat, com confirmação). Os números (notas, total, em aberto) continuam
 * derivados das notas: o cliente se liga às notas pelo documento ou, sem documento, pelo nome normalizado.
 */
export const clientes = pgTable("clientes", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  /** Só dígitos (CPF) ou 14 caracteres (CNPJ). null = sem documento. */
  documento: text("documento"),
  tipo: text("tipo").$type<"PF" | "PJ" | "DESCONHECIDO">().notNull(),
  telefone: text("telefone"),
  email: text("email"),
  observacao: text("observacao"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("clientes_user_idx").on(t.userId),
  uniqueIndex("clientes_user_doc_uq").on(t.userId, t.documento).where(sql`${t.documento} is not null`),
]);

// ───── Planos e assinaturas (sem pagamento: o "checkout" é simulado, provider = "mock") ─────

/** Recursos e limites de um plano. null = sem limite. */
export interface PlanFeatures {
  /** Perguntas ao assistente (turnos em que o modelo responde) por mês-calendário. null = sem limite. */
  perguntasMes: number | null;
  /** Janela semanal (segunda a domingo, São Paulo): impede gastar a cota do mês de uma vez. null = sem limite. */
  perguntasSemana: number | null;
  /** Teto diário (anti-abuso). null = sem limite. */
  perguntasDia: number | null;
  arquivosPorMes: number | null;
  cobrancaWhatsapp: boolean;
  minutas: boolean;
  reservaSelic: boolean;
}

export const plans = pgTable("plans", {
  id: text("id").primaryKey(),                     // slug: "gratis", "pro"
  name: text("name").notNull(),
  priceCents: integer("price_cents").notNull(),
  interval: text("interval").$type<"month" | "year" | "forever">().notNull(),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Frase curta do plano (landing e escolha de plano). */
  lead: text("lead").notNull(),
  /** Itens da lista de recursos, em pt-BR, na ordem de exibição. */
  highlights: jsonb("highlights").$type<string[]>().notNull(),
  features: jsonb("features").$type<PlanFeatures>().notNull(),
});

export const subscriptions = pgTable("subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  planId: text("plan_id").notNull().references(() => plans.id),
  status: text("status").$type<"ACTIVE" | "CANCELED">().notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  /** Fim do período pago. null no plano grátis. */
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  canceledAt: timestamp("canceled_at", { withTimezone: true }),
  provider: text("provider").notNull().default("mock"),
}, (t) => [
  index("subscriptions_user_idx").on(t.userId, t.startedAt),
  uniqueIndex("subscriptions_user_active_uq").on(t.userId).where(sql`${t.status} = 'ACTIVE'`),
]);

/** Pedido de nova senha. O link leva o token; aqui fica só o SHA-256 dele. Vale 30 minutos e uma vez só. */
export const passwordResets = pgTable("password_resets", {
  id: text("id").primaryKey(),                     // sha256 do token
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("password_resets_user_idx").on(t.userId)]);

/** Uso por conta e por mês de recursos com cota mensal (hoje: "arquivos" lidos no chat). */
export const usoMensal = pgTable("uso_mensal", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mes: text("mes").notNull(),                      // "2026-11"
  recurso: text("recurso").notNull(),
  quantidade: integer("quantidade").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.userId, t.mes, t.recurso] })]);

/**
 * Uso de IA: uma linha por chamada ao modelo (chat, leitura de documento, título). Semana e mês saem de SUM sobre
 * um intervalo de ocorreu_em. Créditos = custo ponderado por modelo e cache (ver defaults/precos-ia.ts).
 * Uma pergunta ao assistente é uma linha de reserva (modelo "pergunta" ou "pergunta_extra", 0 token) criada antes do
 * turno; as chamadas ao modelo do turno entram depois com o gasto real. É essa linha que a cota de perguntas conta.
 */
export const usoIa = pgTable("uso_ia", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  ocorreuEm: timestamp("ocorreu_em", { withTimezone: true }).defaultNow().notNull(),
  fonte: text("fonte").$type<"chat" | "documento" | "titulo">().notNull(),
  modelo: text("modelo").notNull(),
  tokensIn: integer("tokens_in").notNull().default(0),
  tokensOut: integer("tokens_out").notNull().default(0),
  cacheWrite: integer("cache_write").notNull().default(0),
  cacheRead: integer("cache_read").notNull().default(0),
  creditos: integer("creditos").notNull().default(0),
  /** Turno do chat (c_...) ou análise do documento (r_...). null no título. */
  refId: text("ref_id"),
}, (t) => [index("uso_ia_user_ocorreu_idx").on(t.userId, t.ocorreuEm)]);

/**
 * Arquivo anexado a uma mensagem do chat. Os bytes ficam no armazenamento de arquivos (src/storage), na chave
 * u/<conta>/c/<conversa>/<id>; aqui só os metadados. Sai junto com a conversa e com a conta.
 */
export const anexos = pgTable("anexos", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** Null depois que a conversa é apagada (só os salvos sobrevivem) e nos envios diretos pela aba Documentos. */
  conversationId: text("conversation_id").references(() => conversations.id, { onDelete: "set null" }),
  messageId: text("message_id"),
  nome: text("nome").notNull(),
  mime: text("mime").notNull(),
  tamanho: integer("tamanho").notNull(),
  sha256: text("sha256").notNull(),
  storageKey: text("storage_key").notNull(),
  /** Salvo na biblioteca (aba Documentos): sobrevive à conversa. */
  salvo: boolean("salvo").notNull().default(false),
  titulo: text("titulo"),
  categoria: text("categoria").$type<"nota_emitida" | "nota_recebida" | "recibo" | "carta_notificacao" | "das_comprovante" | "contrato" | "outro">(),
  observacao: text("observacao"),
  origem: text("origem").$type<"chat" | "upload">().notNull().default("chat"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("anexos_user_conversation_idx").on(t.userId, t.conversationId),
  index("anexos_user_salvo_idx").on(t.userId, t.salvo),
  index("anexos_user_categoria_idx").on(t.userId, t.categoria),
]);

/** Pacote avulso de perguntas extras (checkout simulado). Vale até o fim do mês da compra. */
export const pacotesPerguntas = pgTable("pacotes_perguntas", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  quantidade: integer("quantidade").notNull(),
  precoCents: integer("preco_cents").notNull(),
  compradoEm: timestamp("comprado_em", { withTimezone: true }).defaultNow().notNull(),
  expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
  provider: text("provider").notNull().default("mock"),
}, (t) => [index("pacotes_perguntas_user_idx").on(t.userId, t.expiraEm)]);

export const schema = { anexos, profile, notas, despesas, runs, config, cnaeRules, restrictedTerms, legalBasis, users, sessions, conversations, messages, dasPagamentos, alertasDispensados, usoDiario, clientes, plans, subscriptions, usoMensal, passwordResets, usoIa, pacotesPerguntas };
