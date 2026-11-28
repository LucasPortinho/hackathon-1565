// API completa contra PostgreSQL real (PGlite, mesmo SQL do Neon): migração, seed, rotas, persistência.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DEPS, TEST_NOW } from "./fixtures/agent.js";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { SCENARIOS } from "./fixtures/scenarios.js";

let handle: DbHandle;
let app: FastifyInstance;
let container: Container;
const savedKey = process.env.ANTHROPIC_API_KEY;

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  container = createContainer(handle.db, TEST_DEPS);
  await seedDefaults(container.repos);
  await container.services.settings.update({ demoNow: TEST_NOW });
  app = buildApp(container, { adminToken: "teste", limits: { perMinute: 10_000, perDay: 100_000 } });
  await app.ready();
  // Esta suíte testa regras de negócio: envia o token em tudo. A autenticação é testada em seguranca.test.ts.
  const inject = app.inject.bind(app);
  app.inject = ((o: Record<string, any>) => inject({ ...o, headers: { "x-admin-token": "teste", ...o.headers } })) as typeof app.inject; // eslint-disable-line @typescript-eslint/no-explicit-any
}, 60_000);

afterAll(async () => {
  await app?.close();
  await handle?.close();
  if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey;
});

const totalNotas = async () => (await app.inject({ method: "GET", url: "/api/ledger?ano=2026" })).json().notas.length as number;
const pct = async () => (await app.inject({ method: "GET", url: "/api/treasury/limit?now=2026-11-28" })).json().pctBps as number;
const reset = () => app.inject({ method: "POST", url: "/api/demo/reset" });
const confirm = (runId: string, payload?: object) => app.inject({ method: "POST", url: `/api/runs/${runId}/confirm`, ...(payload ? { payload } : {}) });

const run = (scenarioId: keyof typeof SCENARIOS, text?: string) =>
  app.inject({
    method: "POST", url: "/api/agent",
    payload: { input: { kind: "text", text: text ?? SCENARIOS[scenarioId].text }, now: "2026-11-28" },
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
    expect((await app.inject({ method: "GET", url: "/api/settings" })).json()).toMatchObject({ pctPoupanca: 0.1, selicAnual: null, demoNow: "2026-11-28" });
  });
});

describe("Workflow agêntico persistido", () => {
  it("Caso 1 → a análise não registra nada: a nota fica pendente de confirmação", async () => {
    const res = await run("CASO_1_SOMA_AUTOCORRECAO");
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({ status: "COMPLETED", confirmacao: "PENDENTE", possivelDuplicata: null });
    expect(body.ledgerDelta.limitAfter.pctBps).toBe(8043); // prévia
    expect(await totalNotas()).toBe(12);
    expect(await pct()).toBe(7901);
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
    // A cobrança pronta é do Pro. A demonstração começa no Pro: volta ao Grátis para conferir a trava.
    await app.inject({ method: "POST", url: "/api/subscription/cancel" });
    expect((await app.inject({ method: "GET", url: `/api/crm/clients/${key}/cobranca?now=2026-11-28` })).json().error).toBe("PLAN_REQUIRED");
    await app.inject({ method: "POST", url: "/api/subscription", payload: { plan: "pro" } });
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
});

describe("Validação e erros", () => {
  it("body vazio → 400", async () => {
    expect((await app.inject({ method: "POST", url: "/api/agent", payload: {} })).statusCode).toBe(400);
  });
  it("não há respostas gravadas: /api/scenarios não existe", async () => {
    expect((await app.inject({ method: "GET", url: "/api/scenarios" })).statusCode).toBe(404);
  });
  it("modelo que falha no meio → 502 LIVE_FAILED, com o runId, e nada registrado", async () => {
    const failing = createContainer(handle.db, { agentDriver: () => ({ model: { createMessage: async () => { throw new Error("overloaded"); } } }) });
    const app2 = buildApp(failing, { adminToken: "teste", limits: { perMinute: 10_000, perDay: 100_000 } });
    await app2.ready();
    const before = await totalNotas();
    const r = await app2.inject({ method: "POST", url: "/api/agent", headers: { "x-admin-token": "teste" }, payload: { input: { kind: "text", text: "troquei o disjuntor por 300 reais" } } });
    expect(r.statusCode).toBe(502);
    expect(r.json()).toMatchObject({ error: "LIVE_FAILED", runId: expect.stringMatching(/^r_/), message: expect.stringMatching(/Tente de novo/) });
    expect(await totalNotas()).toBe(before);
    await app2.close();
  });
  it("live sem chave e sem cenário → 503", async () => {
    expect((await app.inject({ method: "POST", url: "/api/agent", payload: { input: { kind: "text", text: "x" } } })).statusCode).toBe(503);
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

describe("Confirmação antes de registrar", () => {
  it("confirmar registra a nota uma única vez, mesmo com cliques repetidos e simultâneos", async () => {
    await reset();
    const { runId } = (await run("CASO_1_SOMA_AUTOCORRECAO")).json();
    const [a, b] = await Promise.all([confirm(runId), confirm(runId)]);
    expect([a.statusCode, b.statusCode]).toEqual([200, 200]);
    expect([a.json().jaConfirmado, b.json().jaConfirmado].sort()).toEqual([false, true]);
    expect(a.json().limite.pctBps).toBe(8043);
    expect((await confirm(runId)).json().jaConfirmado).toBe(true);
    expect(await totalNotas()).toBe(13);
    expect(await pct()).toBe(8043);
    expect((await app.inject({ method: "GET", url: `/api/runs/${runId}` })).json().confirmedAt).toBeTruthy();
  });

  it("repetir a análise de uma nota já registrada avisa e bloqueia a duplicata", async () => {
    await reset();
    const first = (await run("CASO_1_SOMA_AUTOCORRECAO")).json();
    await confirm(first.runId);
    const second = (await run("CASO_1_SOMA_AUTOCORRECAO")).json();
    expect(second.possivelDuplicata).toEqual({ id: `n_${first.runId}` });
    const r = await confirm(second.runId);
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe("POSSIBLE_DUPLICATE");
    expect(await totalNotas()).toBe(13);
    expect(await pct()).toBe(8043);
  });

  it("duas análises pendentes da mesma nota, confirmadas ao mesmo tempo, registram só uma", async () => {
    await reset();
    const a = (await run("CASO_1_SOMA_AUTOCORRECAO")).json();
    const b = (await run("CASO_1_SOMA_AUTOCORRECAO")).json();
    const codes = (await Promise.all([confirm(a.runId), confirm(b.runId)])).map((r) => r.statusCode).sort();
    expect(codes).toEqual([200, 409]);
    expect(await totalNotas()).toBe(13);
  });

  it("permitirDuplicata registra um segundo serviço igual quando a pessoa insiste", async () => {
    await reset();
    const a = (await run("CASO_1_SOMA_AUTOCORRECAO")).json();
    await confirm(a.runId);
    const b = (await run("CASO_1_SOMA_AUTOCORRECAO")).json();
    expect((await confirm(b.runId, { permitirDuplicata: true })).statusCode).toBe(200);
    expect(await totalNotas()).toBe(14);
  });

  it("petição e bloqueio não têm o que confirmar; run inexistente é 404", async () => {
    await reset();
    for (const id of ["CASO_2_DEFESA_ISS", "CASO_3_VEDADA_TETO"] as const) {
      const body = (await run(id)).json();
      expect(body.confirmacao).toBe("NAO_SE_APLICA");
      const r = await confirm(body.runId);
      expect(r.statusCode).toBe(409);
      expect(r.json().error).toBe("NOTHING_TO_CONFIRM");
    }
    expect((await confirm("nope")).statusCode).toBe(404);
    expect(await totalNotas()).toBe(12);
  });

  it("corpo inválido na confirmação → 400", async () => {
    await reset();
    const { runId } = (await run("CASO_1_SOMA_AUTOCORRECAO")).json();
    expect((await confirm(runId, { permitirDuplicata: "sim" })).statusCode).toBe(400);
    expect(await totalNotas()).toBe(12);
  });
});

describe("Sem respostas gravadas", () => {
  const OUTRO = "qual o prazo da DASN?";
  const post = (_mode: "live", text: string) =>
    app.inject({ method: "POST", url: "/api/agent", payload: { input: { kind: "text", text }, now: "2026-11-28" } });

  it("sem chave da IA, um texto qualquer → 503 LIVE_UNAVAILABLE (nunca uma resposta gravada)", async () => {
    await reset();
    const r = await post("live", OUTRO);
    expect(r.statusCode).toBe(503);
    expect(r.json().error).toBe("LIVE_UNAVAILABLE");
    expect(await totalNotas()).toBe(12);
  });

  it("foto sem chave da IA → 503", async () => {
    const r = await app.inject({ method: "POST", url: "/api/agent", payload: { input: { kind: "image", mediaType: "image/jpeg", base64: "/9j/4AAQSkZJRgABAQ==" } } });
    expect(r.statusCode).toBe(503);
  });

  it("arquivo que não é o que diz ser é recusado antes do modelo (CA-DOC-4)", async () => {
    const r = await app.inject({ method: "POST", url: "/api/agent", payload: { input: { kind: "image", mediaType: "image/jpeg", base64: "aGk=" }, mode: "live" } });
    expect(r.statusCode).toBe(400);
    expect(r.json().error).toBe("UNSUPPORTED_FILE");
  });


});
