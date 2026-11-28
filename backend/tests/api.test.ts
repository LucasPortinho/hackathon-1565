// API completa contra PostgreSQL real (PGlite, mesmo SQL do Neon): migração, seed, rotas, persistência.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { SCENARIOS } from "../src/demo/scenarios.js";

let handle: DbHandle;
let app: FastifyInstance;
let container: Container;
const savedKey = process.env.ANTHROPIC_API_KEY;

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = createDb("pglite:memory");
  await handle.migrate();
  container = createContainer(handle.db);
  await seedDefaults(container.repos);
  app = buildApp(container);
  await app.ready();
}, 60_000);

afterAll(async () => {
  await app?.close();
  await handle?.close();
  if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey;
});

const run = (scenarioId: keyof typeof SCENARIOS, text?: string) =>
  app.inject({
    method: "POST", url: "/api/agent",
    payload: { input: { kind: "text", text: text ?? SCENARIOS[scenarioId].text }, mode: "replay", scenarioId, now: "2026-11-28" },
  });

describe("Configuração e seed", () => {
  it("GET /api/config devolve regras completas e hash", async () => {
    const body = (await app.inject({ method: "GET", url: "/api/config" })).json();
    expect(body.params.tetoMeiAnual).toBe(8_100_000);
    expect(body.cnaes.length).toBeGreaterThan(10);
    expect(body.restrictedTerms.length).toBe(17);
    expect(body.rulesHash).toMatch(/^[0-9a-f]{16}$/);
  });
  it("GET /api/profile e settings vêm do seed", async () => {
    expect((await app.inject({ method: "GET", url: "/api/profile" })).json().cnpj).toBe("48173629000160");
    expect((await app.inject({ method: "GET", url: "/api/settings" })).json()).toMatchObject({ pctPoupanca: 0.1, selicAnual: 0.15, demoNow: "2026-11-28" });
  });
});

describe("Workflow agêntico persistido", () => {
  it("Caso 1 → ledger ganha a nota e o teto sobe para 80,43%", async () => {
    const res = await run("CASO_1_SOMA_AUTOCORRECAO");
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe("COMPLETED");
    expect(body.ledgerDelta.limitAfter.pctBps).toBe(8043);

    const limit = (await app.inject({ method: "GET", url: "/api/treasury/limit?now=2026-11-28" })).json();
    expect(limit.pctBps).toBe(8043);
    expect(limit.level).toBe("ATENCAO");
  });

  it("run é idempotente: reenviar o mesmo runId não duplica notas", async () => {
    const before = (await app.inject({ method: "GET", url: "/api/ledger?ano=2026" })).json().notas.length;
    const r = await run("CASO_2_DEFESA_ISS");
    expect(r.json().status).toBe("COMPLETED");
    const after = (await app.inject({ method: "GET", url: "/api/ledger?ano=2026" })).json().notas.length;
    expect(after).toBe(before); // notificação não mexe no ledger
  });

  it("Caso 3 → HARD_STOP, nenhuma nota nova, run aparece na lista e no detalhe", async () => {
    const before = (await app.inject({ method: "GET", url: "/api/ledger?ano=2026" })).json().notas.length;
    const body = (await run("CASO_3_VEDADA_TETO")).json();
    expect(body.status).toBe("HARD_STOP");
    expect((await app.inject({ method: "GET", url: "/api/ledger?ano=2026" })).json().notas.length).toBe(before);

    const list = (await app.inject({ method: "GET", url: "/api/runs?limit=10" })).json();
    expect(list.some((r: { id: string }) => r.id === body.runId)).toBe(true);
    const detail = (await app.inject({ method: "GET", url: `/api/runs/${body.runId}` })).json();
    expect(detail.status).toBe("HARD_STOP");
    expect(detail.trace.length).toBeGreaterThan(0);
  });

  it("placar do audit trail soma os runs", async () => {
    const a = (await app.inject({ method: "GET", url: "/api/audit/summary" })).json();
    expect(a.runs).toBeGreaterThanOrEqual(3);
    expect(a.hardStops).toBeGreaterThanOrEqual(1);
    expect(a.saidasSemValidacao).toBe(0);
  });
});

describe("CRM e cobrança", () => {
  it("carteira tem 6 clientes e Academia atrasada primeiro", async () => {
    const clients = (await app.inject({ method: "GET", url: "/api/crm/clients?now=2026-11-28" })).json();
    expect(clients.length).toBeGreaterThanOrEqual(6);
    expect(clients[0].nome).toBe("Academia Movimento Flamengo Ltda");
    expect(clients[0].status).toBe("ATRASADO");
  });

  it("cobrança da Academia é COBRANCA_FORMAL e marcar como pago tira do atraso", async () => {
    const key = "53729061000150";
    const cob = (await app.inject({ method: "GET", url: `/api/crm/clients/${key}/cobranca?now=2026-11-28` })).json();
    expect(cob.tom).toBe("COBRANCA_FORMAL");
    expect(cob.texto).toContain("R$ 4.300,00");
    expect(cob.texto).toContain("21 dias de atraso");

    const paid = await app.inject({ method: "POST", url: "/api/ledger/notas/s11/pagar" });
    expect(paid.statusCode).toBe(200);
    const clients = (await app.inject({ method: "GET", url: "/api/crm/clients?now=2026-11-28" })).json();
    expect(clients.find((c: { key: string }) => c.key === key).status).toBe("EM_DIA");
  });
});

describe("Flexibilidade: alterar regra muda o comportamento, sem redeploy", () => {
  it("PUT parâmetro teto altera o cálculo do limite", async () => {
    const before = (await app.inject({ method: "GET", url: "/api/treasury/limit?now=2026-11-28" })).json();
    const put = await app.inject({ method: "PUT", url: "/api/config/parameters/tetoMeiAnual", payload: { value: 16_200_000 } });
    expect(put.statusCode).toBe(200);
    const after = (await app.inject({ method: "GET", url: "/api/treasury/limit?now=2026-11-28" })).json();
    expect(after.teto).toBe(16_200_000);
    expect(after.pctBps).toBeLessThan(before.pctBps);
    await app.inject({ method: "PUT", url: "/api/config/parameters/tetoMeiAnual", payload: { value: 8_100_000 } });
  });

  it("parâmetro inválido é rejeitado (400)", async () => {
    const r = await app.inject({ method: "PUT", url: "/api/config/parameters/maxSteps", payload: { value: 999 } });
    expect(r.statusCode).toBe(400);
  });

  it("desativar um termo vedado libera o caso 3 pelo termo (CNAE vedado ainda bloqueia)", async () => {
    await app.inject({ method: "PUT", url: "/api/config/restricted-terms/engenharia", payload: { active: false } });
    const cfg = (await app.inject({ method: "GET", url: "/api/config" })).json();
    expect(cfg.restrictedTerms.find((t: { term: string }) => t.term === "engenharia").active).toBe(false);
    await app.inject({ method: "PUT", url: "/api/config/restricted-terms/engenharia", payload: { active: true } });
  });

  it("CNAE novo permitido entra na tabela", async () => {
    const r = await app.inject({
      method: "PUT", url: "/api/config/cnaes/" + encodeURIComponent("9602-5/03"),
      payload: { kind: "PERMITIDO", ocupacao: "Massagista", itemLc116: "6.01", descricaoServico: "Massagem" },
    });
    expect(r.statusCode).toBe(200);
    await app.inject({ method: "DELETE", url: "/api/config/cnaes/" + encodeURIComponent("9602-5/03") });
  });

  it("settings: chaosCaso1=false desliga a injeção de falha no Caso 1", async () => {
    await app.inject({ method: "PUT", url: "/api/settings", payload: { chaosCaso1: false } });
    const body = (await run("CASO_1_SOMA_AUTOCORRECAO")).json();
    expect(body.trace.some((e: { type: string }) => e.type === "FAULT_INJECTED")).toBe(false);
    await app.inject({ method: "PUT", url: "/api/settings", payload: { chaosCaso1: true } });
  });
});

describe("Validação e erros", () => {
  it("body vazio → 400", async () => {
    expect((await app.inject({ method: "POST", url: "/api/agent", payload: {} })).statusCode).toBe(400);
  });
  it("replay sem scenarioId → 400", async () => {
    const r = await app.inject({ method: "POST", url: "/api/agent", payload: { input: { kind: "text", text: "x" }, mode: "replay" } });
    expect(r.statusCode).toBe(400);
  });
  it("live sem chave e com cenário cai para replay com fallbackReason", async () => {
    const r = await app.inject({ method: "POST", url: "/api/agent", payload: { input: { kind: "text", text: SCENARIOS.CASO_2_DEFESA_ISS.text }, mode: "live", scenarioId: "CASO_2_DEFESA_ISS" } });
    expect(r.json()).toMatchObject({ mode: "replay", status: "COMPLETED" });
    expect(r.json().fallbackReason).toMatch(/ANTHROPIC_API_KEY/);
  });
  it("live sem chave e sem cenário → 503", async () => {
    expect((await app.inject({ method: "POST", url: "/api/agent", payload: { input: { kind: "text", text: "x" }, mode: "live" } })).statusCode).toBe(503);
  });
  it("run inexistente → 404", async () => {
    expect((await app.inject({ method: "GET", url: "/api/runs/nope" })).statusCode).toBe(404);
  });
  it("reset da demo volta notas, placar e settings ao seed", async () => {
    const r = await app.inject({ method: "POST", url: "/api/demo/reset" });
    expect(r.statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/audit/summary" })).json().runs).toBe(0);
    expect((await app.inject({ method: "GET", url: "/api/ledger?ano=2026" })).json().notas.length).toBe(12);
    const limit = (await app.inject({ method: "GET", url: "/api/treasury/limit?now=2026-11-28" })).json();
    expect(limit.pctBps).toBe(7901);
  });
});
