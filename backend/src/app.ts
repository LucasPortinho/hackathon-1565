// src/app.ts — Fastify. POST /api/agent (FLOW-01 §4 passos 1–6).
import Fastify from "fastify";
import cors from "@fastify/cors";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { AgentRunRequest, AgentRunResponse } from "./contracts/index.js";
import { runAgent } from "./agent/graph.js";
import { AnthropicModelClient, ReplayModelClient } from "./agent/model.js";
import { buildReplays } from "./demo/replays.js";
import { SCENARIOS, SCENARIO_IDS } from "./demo/scenarios.js";

const LIVE_TIMEOUT_MS = 25_000;

const profileSchema = z.object({
  nome: z.string(), nomeEmpresarial: z.string(), cnpj: z.string(), cnaePrincipal: z.string(),
  tipoAtividade: z.enum(["SERVICOS", "COMERCIO_INDUSTRIA", "AMBOS"]),
  dataAbertura: z.string(), optanteSimeiDesde: z.string(), bairro: z.string(),
  municipio: z.literal("Rio de Janeiro"), uf: z.literal("RJ"), chavePix: z.string(),
});

const ledgerSchema = z.object({
  ano: z.number().int(),
  notas: z.array(z.record(z.string(), z.unknown())),
  despesas: z.array(z.record(z.string(), z.unknown())),
});

export const agentRequestSchema = z.object({
  input: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("text"), text: z.string().min(1) }),
    z.object({
      kind: z.literal("image"), mediaType: z.enum(["image/jpeg", "image/png"]),
      base64: z.string().min(1), caption: z.string().optional(),
    }),
  ]),
  profile: profileSchema,
  ledger: ledgerSchema,
  scenarioId: z.enum(SCENARIO_IDS as [string, ...string[]]).optional(),
  mode: z.enum(["live", "replay"]),
  faultInjection: z.enum(["MATH_DRIFT_FIRST_CALL"]).nullable().optional(),
  now: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).refine((b) => b.mode !== "replay" || !!b.scenarioId, { message: "mode=replay exige scenarioId", path: ["scenarioId"] });

/** Data de hoje em São Paulo (padrão do run quando `now` não vem). */
export function todaySP(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

const withTimeout = <T>(p: Promise<T>, ms: number) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`TIMEOUT_${ms}MS`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

export function buildApp() {
  const app = Fastify({ logger: false, bodyLimit: 5 * 1024 * 1024 });
  app.register(cors, { origin: true });

  app.get("/health", async () => ({ ok: true }));

  app.get("/api/scenarios", async () =>
    SCENARIO_IDS.map((id) => ({ id, title: SCENARIOS[id].title, text: SCENARIOS[id].text, faultInjection: SCENARIOS[id].faultInjection })),
  );

  app.post("/api/agent", async (request, reply) => {
    const parsed = agentRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "BAD_REQUEST", issues: parsed.error.issues });
    }
    const body = parsed.data;
    const scenario = body.scenarioId ? SCENARIOS[body.scenarioId as keyof typeof SCENARIOS] : undefined;
    const now = body.now ?? todaySP();
    const runId = "r_" + randomBytes(4).toString("hex");
    // ledger/notas chegam do cliente (localStorage); a forma completa é conferida pelo Harness ao usar.
    const req: AgentRunRequest = {
      ...(body as unknown as AgentRunRequest),
      faultInjection: body.faultInjection ?? scenario?.faultInjection ?? null,
      now,
    };

    if (body.mode === "replay") {
      const res = await runReplay(req, runId, body.scenarioId as keyof ReturnType<typeof buildReplays>);
      return reply.send(res);
    }

    // live → (falha ou sem chave) → replay, se houver scenarioId
    const apiKey = process.env.ANTHROPIC_API_KEY;
    let fallbackReason: string | undefined;
    if (!apiKey) fallbackReason = "ANTHROPIC_API_KEY ausente";
    else {
      try {
        const res = await withTimeout(
          runAgent(req, { model: new AnthropicModelClient(apiKey), now, runId }),
          LIVE_TIMEOUT_MS,
        );
        if (res.status !== "ERROR" || !scenario) return reply.send(res);
        fallbackReason = res.errorMessage ?? "erro no live";
      } catch (err) {
        if (!scenario) {
          return reply.code(502).send({ error: "LIVE_FAILED", message: err instanceof Error ? err.message : String(err) });
        }
        fallbackReason = err instanceof Error ? err.message : String(err);
      }
    }
    if (!scenario) {
      return reply.code(503).send({ error: "LIVE_UNAVAILABLE", message: fallbackReason });
    }
    const res = await runReplay(req, runId, body.scenarioId as keyof ReturnType<typeof buildReplays>);
    return reply.send({ ...res, fallbackReason });
  });

  return app;
}

async function runReplay(req: AgentRunRequest, runId: string, scenarioId: keyof ReturnType<typeof buildReplays>): Promise<AgentRunResponse> {
  const model = new ReplayModelClient(buildReplays()[scenarioId]);
  const res = await runAgent({ ...req, mode: "replay" }, { model, now: req.now ?? todaySP(), runId });
  return { ...res, mode: "replay" };
}
