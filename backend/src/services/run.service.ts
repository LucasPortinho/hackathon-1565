// Execução do agente: carrega regras/perfil/ledger do banco, roda o grafo, persiste o run e aplica o ledgerDelta.
import { randomBytes } from "node:crypto";
import type { AgentInput, AgentRunRequest, AgentRunResponse, FaultInjection, ScenarioId } from "../contracts/index.js";
import { runAgent } from "../agent/graph.js";
import { AnthropicModelClient, ReplayModelClient } from "../agent/model.js";
import { buildReplays } from "../demo/replays.js";
import { SCENARIOS, SCENARIO_IDS } from "../demo/scenarios.js";
import type { Repositories } from "../repositories/index.js";
import type { ConfigService } from "./config.service.js";
import type { LedgerService } from "./ledger.service.js";
import type { ProfileService } from "./profile.service.js";
import type { SettingsService } from "./settings.service.js";
import { resolveNow } from "./clock.js";
import { HttpError, notFound } from "./errors.js";
import type { Rules } from "../rules/types.js";

export interface AgentRunBody {
  input: AgentInput;
  mode: "live" | "replay";
  scenarioId?: ScenarioId;
  faultInjection?: FaultInjection;
  now?: string;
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
    },
  ) {}

  scenarios() {
    return SCENARIO_IDS.map((id) => ({ id, title: SCENARIOS[id].title, text: SCENARIOS[id].text, faultInjection: SCENARIOS[id].faultInjection }));
  }

  async execute(body: AgentRunBody): Promise<AgentRunResponse> {
    const { config, ledger, profile, settings } = this.deps;
    const rules: Rules = await config.loadRules();
    const now = await resolveNow(body.now, settings);
    const cfg = await settings.get();
    const scenario = body.scenarioId ? SCENARIOS[body.scenarioId] : undefined;
    if (body.mode === "replay" && !scenario) throw new HttpError(400, "BAD_REQUEST", "mode=replay exige scenarioId");

    // Chaos: o pedido vence; senão o cenário, respeitando a chave `setting.chaosCaso1`.
    const faultInjection: FaultInjection =
      body.faultInjection !== undefined ? body.faultInjection
      : scenario?.faultInjection && (scenario.id !== "CASO_1_SOMA_AUTOCORRECAO" || cfg.chaosCaso1) ? scenario.faultInjection
      : null;

    const req: AgentRunRequest = {
      input: body.input,
      profile: await profile.get(),
      ledger: await ledger.snapshot(Number(now.slice(0, 4))),
      scenarioId: body.scenarioId,
      mode: body.mode,
      faultInjection,
      now,
    };
    const runId = "r_" + randomBytes(4).toString("hex");

    let res: AgentRunResponse | undefined;
    let fallbackReason: string | undefined;
    if (body.mode === "live") {
      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        fallbackReason = "ANTHROPIC_API_KEY ausente";
      } else {
        try {
          const live = await withTimeout(
            runAgent({ ...req, mode: "live" }, { rules, model: new AnthropicModelClient(apiKey), now, runId }),
            rules.params.liveTimeoutMs,
          );
          if (live.status !== "ERROR" || !scenario) res = live;
          else fallbackReason = live.errorMessage ?? "erro no live";
        } catch (err) {
          if (!scenario) throw new HttpError(502, "LIVE_FAILED", err instanceof Error ? err.message : String(err));
          fallbackReason = err instanceof Error ? err.message : String(err);
        }
      }
    }
    if (!res) {
      if (!scenario) throw new HttpError(503, "LIVE_UNAVAILABLE", fallbackReason ?? "live indisponível");
      const model = new ReplayModelClient(buildReplays()[scenario.id]);
      res = await runAgent({ ...req, mode: "replay" }, { rules, model, now, runId });
      res = { ...res, mode: "replay" };
    }
    res = { ...res, ...(fallbackReason ? { fallbackReason } : {}) };

    await this.persist(res, rules.hash, scenario?.id ?? null);
    return res;
  }

  /** Idempotente por runId: um run aplicado nunca duplica notas no ledger. */
  private async persist(res: AgentRunResponse, rulesHash: string, scenarioId: string | null) {
    const { repos, ledger } = this.deps;
    if (await repos.runs.exists(res.runId)) return;
    await repos.runs.insert({
      id: res.runId, status: res.status, caso: res.caso, mode: res.mode, scenarioId,
      fallbackReason: res.fallbackReason ?? null, errorMessage: res.errorMessage ?? null, rulesHash,
      deliverable: res.deliverable, ledgerDelta: res.ledgerDelta, trace: res.trace, metrics: res.metrics,
    });
    if (res.ledgerDelta) await ledger.applyDelta(res.ledgerDelta);
  }

  async list(limit: number) {
    const rows = await this.deps.repos.runs.list(limit);
    return rows.map(({ trace: _trace, ...rest }) => ({ ...rest, traceEvents: _trace.length }));
  }

  async get(id: string) {
    const row = await this.deps.repos.runs.get(id);
    if (!row) throw notFound(`Run não encontrado: ${id}`);
    return row;
  }

  /** Placar do Audit Trail (somado sobre todos os runs). */
  async audit() {
    const rows = await this.deps.repos.runs.all();
    const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
    return {
      runs: rows.length,
      toolCalls: sum((r) => r.metrics.toolCalls),
      blocks: sum((r) => r.metrics.blocks),
      selfCorrections: sum((r) => r.metrics.selfCorrections),
      hardStops: rows.filter((r) => r.status === "HARD_STOP").length,
      saidasSemValidacao: 0, // por construção: todo PASS passa por um guard
    };
  }

  /** Resolve `now` para as rotas que precisam (exposto para o controller de runs se preciso). */
  async resolveNow(explicit?: string) { return resolveNow(explicit, this.deps.settings); }
}
