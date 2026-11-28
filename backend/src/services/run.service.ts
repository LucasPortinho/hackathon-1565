// Execução do agente: carrega regras/perfil/ledger do banco, roda o grafo, persiste o run e aplica o ledgerDelta.
import { randomBytes } from "node:crypto";
import type { AgentInput, AgentRunRequest, AgentRunResponse } from "../contracts/index.js";
import { runAgent, type RunDeps } from "../agent/graph.js";
import type { UsoIaService } from "./uso-ia.service.js";
import { AnthropicModelClient, type ModelClient } from "../agent/model.js";
import { findDuplicate } from "../engines/duplicates.js";
import { hashTexto, validarArquivo, validarXml } from "../engines/arquivos.js";
import { parseNotaXml } from "../engines/nota-xml.js";
import { runFromNotaXml } from "../harness/importacao.js";
import type { Repositories } from "../repositories/index.js";
import type { ConfigService } from "./config.service.js";
import type { LedgerService } from "./ledger.service.js";
import type { ProfileService } from "./profile.service.js";
import type { SettingsService } from "./settings.service.js";
import type { TreasuryService } from "./treasury.service.js";
import { resolveNow } from "./clock.js";
import { HttpError, notFound } from "./errors.js";
import type { Rules } from "../rules/types.js";

export const UNDO_WINDOW_MS = 24 * 3_600_000;

export interface AgentRunBody {
  /** Conta dona do run: o perfil e o ledger vêm dela, e só ela vê e confirma. */
  userId: string;
  input: AgentInput;
  now?: string;
}

/**
 * Modelo do agente de documentos. Em produção é sempre a API da Anthropic; os testes injetam um roteiro.
 * Devolver undefined = usar a API.
 */
export type AgentDriver = (input: AgentInput) => { model: ModelClient; firstExtraction?: RunDeps["firstExtraction"] } | undefined;

/** Tipo e hash do que foi enviado. Imagem e PDF são validados aqui (tipo real, tamanho, páginas), antes do modelo. */
export function inspectInput(input: AgentInput): { kind: AgentInput["kind"]; hash: string } {
  if (input.kind === "text") return { kind: "text", hash: hashTexto(input.text) };
  const v = validarArquivo(input.base64, input.kind === "pdf" ? "pdf" : "imagem");
  if (!v.ok) throw new HttpError(400, "UNSUPPORTED_FILE", v.erro);
  if (input.kind === "image" && v.tipo !== input.mediaType) throw new HttpError(400, "UNSUPPORTED_FILE", "O conteúdo da imagem não corresponde ao tipo informado.");
  return { kind: input.kind, hash: v.hash };
}

const withTimeout = <T>(p: Promise<T>, ms: number) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`TIMEOUT_${ms}MS`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

export class RunService {
  constructor(
    private readonly deps: {
      repos: Repositories; config: ConfigService; ledger: LedgerService; profile: ProfileService; settings: SettingsService;
      treasury: TreasuryService;
      /** Mede o uso de IA da conta. Sem ele, nada é medido. */
      usoIa?: UsoIaService;
      /** Só testes: roteiro do modelo no lugar da API. */
      agentDriver?: AgentDriver;
    },
  ) {}

  async execute(body: AgentRunBody): Promise<AgentRunResponse> {
    const { config, ledger, profile, settings } = this.deps;
    const inspected = inspectInput(body.input);
    const rules: Rules = await config.loadRules();
    const now = await resolveNow(body.now, settings);
    const req: AgentRunRequest = {
      input: body.input,
      profile: await profile.get(body.userId),
      ledger: await ledger.snapshot(body.userId, Number(now.slice(0, 4))),
      now,
    };
    const runId = "r_" + randomBytes(4).toString("hex");
    const injected = this.deps.agentDriver?.(body.input);
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!injected && !apiKey) throw new HttpError(503, "LIVE_UNAVAILABLE", "O assistente está sem a chave da IA no servidor. Tente mais tarde.");
    const base = injected?.model ?? new AnthropicModelClient(apiKey!);
    const model = this.deps.usoIa ? this.deps.usoIa.wrap(base, { userId: body.userId, fonte: "documento", refId: runId }) : base;
    let res: AgentRunResponse;
    try {
      res = await withTimeout(runAgent(req, { rules, model, now, runId, firstExtraction: injected?.firstExtraction }), rules.params.liveTimeoutMs);
    } catch (err) {
      console.error("agente:", err instanceof Error ? err.message : err);
      throw new HttpError(502, "LIVE_FAILED", "Não consegui analisar o documento agora. Tente de novo em instantes.");
    }
    const out = await this.finish(body.userId, res, rules.hash, inspected);
    // O modelo falhou no meio (a análise fica no histórico): a pessoa vê um erro de verdade e pode tentar de novo.
    if (out.status === "ERROR") throw new HttpError(502, "LIVE_FAILED", "Não consegui analisar o documento agora. Tente de novo em instantes.", { runId: out.runId });
    return out;
  }

  /** XML de nota já emitida: lido sem o modelo, com a mesma confirmação dos outros documentos. */
  async importXml(userId: string, xml: string, opts: { now?: string } = {}): Promise<AgentRunResponse> {
    const v = validarXml(xml);
    if (!v.ok) throw new HttpError(400, "UNSUPPORTED_FILE", v.erro);
    const parsed = parseNotaXml(xml);
    if (!parsed.ok) throw new HttpError(400, "UNSUPPORTED_FILE", parsed.erro);
    const { config, ledger, profile, settings } = this.deps;
    const rules = await config.loadRules();
    const now = await resolveNow(opts.now, settings);
    const p = await profile.get(userId);
    const snap = await ledger.snapshot(userId, Number(now.slice(0, 4)));
    const res = runFromNotaXml(parsed.nota, { runId: "r_" + randomBytes(4).toString("hex"), profile: p, ledger: snap, now, rules });
    // A chave de acesso identifica a nota mesmo se o arquivo vier diferente (outro download, outra formatação).
    const hash = parsed.nota.chave ? "chave:" + parsed.nota.chave : v.hash;
    return this.finish(userId, res, rules.hash, { kind: "xml", hash });
  }

  /** Marca pendência e possível duplicata, e guarda o run. A análise nunca registra nada: isso só acontece em confirm(). */
  private async finish(userId: string, res: AgentRunResponse, rulesHash: string, input: { kind: string; hash: string }) {
    const duplicate = res.ledgerDelta ? await this.duplicateOf(userId, res.ledgerDelta, input.hash, res.runId) : null;
    const out: AgentRunResponse = {
      ...res,
      confirmacao: res.ledgerDelta ? "PENDENTE" : "NAO_SE_APLICA",
      possivelDuplicata: duplicate ? { id: duplicate } : null,
    };
    await this.persist(userId, out, rulesHash, input);
    return out;
  }

  /** Mesmo cliente, valor e data no ledger, ou o mesmo documento (hash) já confirmado. */
  private async duplicateOf(userId: string, delta: NonNullable<AgentRunResponse["ledgerDelta"]>, hash: string | null, runId: string) {
    const porDados = findDuplicate(await this.deps.ledger.snapshot(userId, delta.limitAfter.ano), delta);
    if (porDados) return porDados;
    return hash ? this.deps.repos.runs.confirmedWithHash(userId, hash, runId) : null;
  }

  /** Confirmações em fila: duas ao mesmo tempo não passam juntas pela checagem de duplicata (vale por instância da API). */
  private queue: Promise<unknown> = Promise.resolve();

  confirm(userId: string, id: string, opts: { permitirDuplicata?: boolean } = {}) {
    const task = this.queue.then(() => this.applyConfirmation(userId, id, opts));
    this.queue = task.catch(() => undefined);
    return task;
  }

  /** Registra no ledger o que a pessoa confirmou. Idempotente por runId. */
  private async applyConfirmation(userId: string, id: string, opts: { permitirDuplicata?: boolean }) {
    const { repos, ledger, settings, treasury } = this.deps;
    const run = await this.get(userId, id);
    const delta = run.ledgerDelta;
    if (run.status !== "COMPLETED" || !delta) {
      throw new HttpError(409, "NOTHING_TO_CONFIRM", "Esta análise não gerou nota nem despesa para registrar.");
    }
    const jaConfirmado = !!run.confirmedAt;
    if (!jaConfirmado) {
      const duplicate = await this.duplicateOf(userId, delta, run.inputHash, run.id);
      if (duplicate && !opts.permitirDuplicata) {
        throw new HttpError(409, "POSSIBLE_DUPLICATE",
          `Já existe um registro igual (${duplicate}). Para registrar mesmo assim, envie permitirDuplicata: true.`);
      }
      // Grava antes de marcar: se falhar no meio, repetir é seguro (os ids vêm do runId).
      await ledger.applyDelta(userId, delta);
      await repos.runs.markConfirmed(id);
    }
    return {
      runId: id,
      confirmacao: "CONFIRMADA" as const,
      jaConfirmado,
      limite: await treasury.limit(userId, await resolveNow(undefined, settings)),
    };
  }

  /** Guarda o run (histórico e Audit Trail). */
  private async persist(userId: string, res: AgentRunResponse, rulesHash: string, input: { kind: string; hash: string }) {
    const { repos } = this.deps;
    if (await repos.runs.exists(res.runId)) return;
    await repos.runs.insert({
      id: res.runId, userId, status: res.status, caso: res.caso, mode: res.mode, scenarioId: null,
      fallbackReason: null, errorMessage: res.errorMessage ?? null, rulesHash,
      deliverable: res.deliverable, ledgerDelta: res.ledgerDelta, trace: res.trace, metrics: res.metrics,
      inputKind: input.kind, inputHash: input.hash,
    });
  }

  /** Desfaz uma confirmação em até 24 h (SPEC CA-ACT-3): tira o registro do ledger e a análise volta a pendente. */
  async undo(userId: string, id: string) {
    const run = await this.get(userId, id);
    if (!run.confirmedAt) throw new HttpError(409, "NOT_CONFIRMED", "Esta análise não foi registrada.");
    if (Date.now() - run.confirmedAt.getTime() > UNDO_WINDOW_MS) {
      throw new HttpError(409, "UNDO_EXPIRED", "Passou o prazo de 24 h para desfazer. Exclua o registro em Finanças.");
    }
    await this.deps.repos.ledger.deleteByRun(userId, id);
    await this.deps.repos.runs.unmarkConfirmed(userId, id);
    return { runId: id, confirmacao: "PENDENTE" as const, limite: await this.deps.treasury.limit(userId, await resolveNow(undefined, this.deps.settings)) };
  }

  linkConversation(userId: string, runId: string, conversationId: string) {
    return this.deps.repos.runs.linkConversation(userId, [runId], conversationId);
  }

  async list(userId: string, limit: number) {
    const rows = await this.deps.repos.runs.list(userId, limit);
    return rows.map(({ trace: _trace, ...rest }) => ({ ...rest, traceEvents: _trace.length }));
  }

  async get(userId: string, id: string) {
    const row = await this.deps.repos.runs.get(userId, id);
    if (!row) throw notFound(`Run não encontrado: ${id}`);
    return row;
  }

  /** Placar do Audit Trail (somado sobre os runs da conta). */
  async audit(userId: string) {
    const rows = await this.deps.repos.runs.all(userId);
    const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
    return {
      runs: rows.length,
      toolCalls: sum((r) => r.metrics.toolCalls),
      blocks: sum((r) => r.metrics.blocks),
      selfCorrections: sum((r) => r.metrics.selfCorrections),
      hardStops: rows.filter((r) => r.status === "HARD_STOP").length,
    };
  }

  /** Resolve `now` para as rotas que precisam (exposto para o controller de runs se preciso). */
  async resolveNow(explicit?: string) { return resolveNow(explicit, this.deps.settings); }
}
