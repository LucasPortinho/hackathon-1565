// DAS por competência, alertas, correção/exclusão de registro e desfazer confirmação, pela API e por conta
// (SPEC Parte II: CA-INT-1..3, CA-ACT-3, CA-ISO-2).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DEPS, TEST_NOW } from "./fixtures/agent.js";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { DEMO_USER, seedDefaults } from "../src/db/seed.js";
import { AuthService } from "../src/services/auth.service.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { DEMO_PROFILE } from "../src/defaults/demo.js";
import { SCENARIOS } from "./fixtures/scenarios.js";
import { runs } from "../src/db/schema.js";
import { eq } from "drizzle-orm";

let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
let demo = "";
let ip = 0;
const savedKey = process.env.ANTHROPIC_API_KEY;
const NOW = "2026-11-28";
const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];

async function entrar(email: string, password: string) {
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password }, remoteAddress: `10.90.0.${++ip}` });
  const cookie = cookieOf(r);
  await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } });
  return { cookie, userId: r.json().user.id as string };
}
const api = (cookie: string, method: string, url: string, payload?: object) =>
  app.inject({ method: method as "GET", url, headers: { cookie }, ...(payload ? { payload } : {}), remoteAddress: `10.91.0.${++ip % 250}` });

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  c = createContainer(handle.db, TEST_DEPS);
  await seedDefaults(c.repos);
  await c.services.settings.update({ demoNow: TEST_NOW });
  await c.services.settings.update({ demoNow: NOW });
  app = buildApp(c, { adminToken: "segredo", corsOrigins: [], limits: { perMinute: 1000, perDay: 10_000 }, loginPerMinute: 1000 });
  await app.ready();
  demo = (await entrar(DEMO_USER.email, DEMO_USER.password)).cookie;
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

describe("DAS por competência e alertas", () => {
  it("demo: outubro em atraso e teto em atenção; marcar o DAS tira o alerta, desmarcar devolve", async () => {
    const das = (await api(demo, "GET", "/api/das")).json();
    expect(das.find((d: { competencia: string }) => d.competencia === "2026-09").situacao).toBe("PAGO");
    expect(das.find((d: { competencia: string }) => d.competencia === "2026-10")).toMatchObject({ situacao: "VENCIDO", valor: 8605, vencimento: "2026-11-20" });

    const chaves = async () => (await api(demo, "GET", "/api/alertas")).json().map((a: { chave: string }) => a.chave);
    expect(await chaves()).toEqual(["DAS_VENCIDO_2026-10", "COBRANCA_53729061000150_2026-11"]);

    const pago = await api(demo, "POST", "/api/das/2026-10/pago", { pagoEm: "2026-11-25" });
    expect(pago.json()).toMatchObject({ situacao: "PAGO", pagoEm: "2026-11-25" });
    expect(await chaves()).not.toContain("DAS_VENCIDO_2026-10");
    await api(demo, "DELETE", "/api/das/2026-10/pago");
    expect(await chaves()).toContain("DAS_VENCIDO_2026-10");

    expect((await api(demo, "POST", "/api/das/2026-13/pago")).statusCode).toBe(400);
    expect((await api(demo, "POST", "/api/das/2027-01/pago")).statusCode).toBe(400);
    expect((await api(demo, "POST", "/api/das/2026-10/pago", { pagoEm: "2026-12-01" })).statusCode).toBe(400);
  });

  it("dispensar um alerta some com ele só para esta conta", async () => {
    expect((await api(demo, "POST", "/api/alertas/COBRANCA_53729061000150_2026-11/dispensar")).statusCode).toBe(200);
    expect((await api(demo, "GET", "/api/alertas")).json().map((a: { chave: string }) => a.chave)).not.toContain("COBRANCA_53729061000150_2026-11");
    expect((await api(demo, "POST", "/api/alertas/../../x/dispensar")).statusCode).toBeGreaterThanOrEqual(400);
  });
});

describe("corrigir, excluir e desfazer (CA-ACT-3)", () => {
  it("confirmação desfeita em 24 h sai do ledger e volta a pendente; depois disso, 409", async () => {
    const run = (await api(demo, "POST", "/api/chat", { mensagem: SCENARIOS.CASO_1_SOMA_AUTOCORRECAO.text })).json().documento;
    const notas = async () => (await api(demo, "GET", "/api/ledger?ano=2026")).json().notas.length;
    const antes = await notas();
    expect((await api(demo, "POST", `/api/runs/${run.runId}/confirm`, {})).statusCode).toBe(200);
    expect(await notas()).toBe(antes + 1);
    const undo = await api(demo, "POST", `/api/runs/${run.runId}/desfazer`);
    expect(undo.statusCode).toBe(200);
    expect(undo.json().confirmacao).toBe("PENDENTE");
    expect(await notas()).toBe(antes);
    expect((await api(demo, "POST", `/api/runs/${run.runId}/desfazer`)).json().error).toBe("NOT_CONFIRMED");

    await api(demo, "POST", `/api/runs/${run.runId}/confirm`, {});
    await handle.db.update(runs).set({ confirmedAt: new Date(Date.now() - 25 * 3_600_000) }).where(eq(runs.id, run.runId));
    expect((await api(demo, "POST", `/api/runs/${run.runId}/desfazer`)).json().error).toBe("UNDO_EXPIRED");

    // Excluir o registro também devolve a análise a pendente: dá para confirmar de novo, sem duplicar.
    expect((await api(demo, "DELETE", `/api/ledger/notas/n_${run.runId}`)).statusCode).toBe(200);
    expect(await notas()).toBe(antes);
    expect((await api(demo, "POST", `/api/runs/${run.runId}/confirm`, {})).json().jaConfirmado).toBe(false);
  });

  it("corrige valor e data de uma nota; campo desconhecido ou vazio → 400", async () => {
    const nota = (await api(demo, "GET", "/api/ledger?ano=2026")).json().notas.find((n: { id: string }) => n.id === "s01");
    const r = await api(demo, "PATCH", `/api/ledger/notas/${nota.id}`, { valor: 620_100, dataEmissao: "2026-01-16" });
    expect(r.json()).toMatchObject({ valor: 620_100, dataEmissao: "2026-01-16" });
    expect((await api(demo, "PATCH", `/api/ledger/notas/${nota.id}`, { userId: "outro" })).statusCode).toBe(400);
    expect((await api(demo, "PATCH", `/api/ledger/notas/${nota.id}`, {})).statusCode).toBe(400);
    expect((await api(demo, "PATCH", `/api/ledger/notas/${nota.id}`, { valor: -5 })).statusCode).toBe(400);
    // Marcar como paga e voltar a em aberto.
    expect((await api(demo, "POST", "/api/ledger/notas/s11/pagar", {})).json().pago).toBe(true);
    expect((await api(demo, "POST", "/api/ledger/notas/s11/pagar", { pago: false })).json().pago).toBe(false);
  });

  it("outra conta não corrige, não exclui, não desfaz e não marca DAS de ninguém", async () => {
    await new AuthService(c.repos).ensureUser("intrusa@x.com", "Intrusa", "senha-intrusa");
    const { cookie, userId } = await entrar("intrusa@x.com", "senha-intrusa");
    await c.repos.profile.upsert(userId, DEMO_PROFILE);
    expect((await api(cookie, "PATCH", "/api/ledger/notas/s01", { valor: 1 })).statusCode).toBe(404);
    expect((await api(cookie, "DELETE", "/api/ledger/notas/s01")).statusCode).toBe(404);
    expect((await api(cookie, "POST", "/api/ledger/notas/s11/pagar", {})).statusCode).toBe(404);
    const someRun = (await api(demo, "GET", "/api/runs")).json()[0].id;
    expect((await api(cookie, "POST", `/api/runs/${someRun}/desfazer`)).statusCode).toBe(404);
    await api(cookie, "POST", "/api/das/2026-10/pago");
    expect((await api(demo, "GET", "/api/das")).json().find((d: { competencia: string }) => d.competencia === "2026-10").situacao).toBe("VENCIDO");
    // Conta nova: o atraso só conta a partir de quando o Emprio passou a acompanhar (o 1º DAS registrado ou a criação
    // da conta). Os meses anteriores ficam "sem registro" e não viram alerta de atraso.
    expect((await api(cookie, "GET", "/api/alertas")).json().filter((a: { chave: string }) => a.chave.startsWith("DAS_VENCIDOS"))).toHaveLength(0);
    expect((await api(cookie, "GET", "/api/das")).json().find((d: { competencia: string }) => d.competencia === "2026-01").situacao).toBe("SEM_REGISTRO");
  });
});
