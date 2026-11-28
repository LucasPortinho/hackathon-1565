// Achados da auditoria: regras sem autenticação, termo que quebrava a análise, entradas inválidas e custo aberto.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DEPS, TEST_NOW } from "./fixtures/agent.js";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { DEMO_USER, seedDefaults } from "../src/db/seed.js";
import { meiLegalBoundaryGuard } from "../src/harness/guards.js";
import { SCENARIOS } from "./fixtures/scenarios.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";

let handle: DbHandle;
let app: FastifyInstance;
let cookie = "";
const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];
/** Entra e aceita o aviso de privacidade atual, como a interface faz no primeiro uso. */
const login = async (email = DEMO_USER.email, password = DEMO_USER.password, remoteAddress = "10.50.0.1") => {
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password }, remoteAddress });
  if (r.statusCode === 200) {
    await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie: cookieOf(r) }, payload: { versao: PRIVACY_VERSION } });
  }
  return r;
};
const savedKey = process.env.ANTHROPIC_API_KEY;
const admin = { "x-admin-token": "segredo" };

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  const c = createContainer(handle.db, TEST_DEPS);
  await seedDefaults(c.repos);
  await c.services.settings.update({ demoNow: TEST_NOW });
  app = buildApp(c, { adminToken: "segredo", corsOrigins: ["http://localhost:3000"], limits: { perMinute: 3, perDay: 100 }, loginPerMinute: 5 });
  await app.ready();
  cookie = cookieOf(await login());
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

const WRITES: [string, string, object?][] = [
  ["PUT", "/api/config/prompts/system", { value: "x" }], ["PUT", "/api/config/restricted-terms/abc", { active: true }],
  ["PUT", "/api/config/legal-basis/LB_X", { citacao: "Lei falsa", texto: "x" }], ["DELETE", "/api/config/cnaes/4321-5%2F00"],
  ["PUT", "/api/profile", {}], ["PUT", "/api/settings", { demoNow: "2026-01-01" }], ["POST", "/api/demo/reset"],
];

describe("escritas exigem token", () => {
  it.each(WRITES)("%s %s sem token → 401", async (method, url, payload) => {
    const r = await app.inject({ method: method as "PUT", url, ...(payload ? { payload } : {}) });
    expect(r.statusCode).toBe(401);
  });
  it("token errado → 401; certo → 200; leitura exige login", async () => {
    expect((await app.inject({ method: "POST", url: "/api/demo/reset", headers: { "x-admin-token": "outro" } })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/api/demo/reset", headers: admin })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/config" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/api/config", headers: { cookie } })).statusCode).toBe(200);
  });
  it("logada, a pessoa edita perfil e configurações, mas não as regras nem o reset", async () => {
    const profile = (await app.inject({ method: "GET", url: "/api/profile", headers: { cookie } })).json();
    expect((await app.inject({ method: "PUT", url: "/api/profile", headers: { cookie }, payload: profile })).statusCode).toBe(200);
    expect((await app.inject({ method: "PUT", url: "/api/settings", headers: { cookie }, payload: { pctPoupanca: 0.1 } })).statusCode).toBe(200);
    expect((await app.inject({ method: "PUT", url: "/api/settings", headers: { cookie }, payload: { demoNow: "2026-12-01" } })).statusCode).toBe(401);
    expect((await app.inject({ method: "PUT", url: "/api/settings", headers: { cookie }, payload: { demoNow: "2026-01-01" } })).statusCode).toBe(401);
    expect((await app.inject({ method: "PUT", url: "/api/settings", headers: { ...admin, cookie }, payload: { demoNow: "2026-11-28" } })).statusCode).toBe(200);
    expect((await app.inject({ method: "PUT", url: "/api/config/prompts/system", headers: { cookie }, payload: { value: "x" } })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/api/demo/reset", headers: { cookie } })).statusCode).toBe(401);
  });
  it("variações de caminho não escapam do token", async () => {
    for (const url of ["/api//config/prompts/system", "/api/config/prompts/system/?a=1", "/api/%63onfig/prompts/system"]) {
      expect((await app.inject({ method: "PUT", url, payload: { value: "x" } })).statusCode).not.toBe(200);
    }
  });
  it("sem ADMIN_TOKEN configurado, as escritas ficam desligadas", async () => {
    const c = createContainer(handle.db, TEST_DEPS);
    const closed = buildApp(c, { adminToken: "" });
    await closed.ready();
    expect((await closed.inject({ method: "POST", url: "/api/demo/reset", headers: { "x-admin-token": "" } })).statusCode).toBe(401);
    await closed.close();
  });
  it("CORS só para origens listadas", async () => {
    const pre = (origin: string) => app.inject({ method: "OPTIONS", url: "/api/chat", headers: { origin, "access-control-request-method": "POST" } });
    expect((await pre("http://localhost:3000")).headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect((await pre("https://qualquer.site")).headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("entradas inválidas", () => {
  it("termo com caractere de regex é recusado, e um já gravado não quebra o guard", async () => {
    expect((await app.inject({ method: "PUT", url: "/api/config/restricted-terms/%28", headers: admin, payload: { active: true } })).statusCode).toBe(400);
    expect(() => meiLegalBoundaryGuard({ cnae: null, rawText: "serviço (urgente)", cnaesVedados: [], palavrasVedadas: ["(", "a+b)"] })).not.toThrow();
  });
  it.each([["cnpj com dígito errado", { cnpj: "11111111111111" }], ["data impossível", { dataAbertura: "2026-13-45" }], ["data em texto", { optanteSimeiDesde: "ontem" }]])("perfil: %s → 400", async (_l, patch) => {
    const profile = (await app.inject({ method: "GET", url: "/api/profile" })).json();
    expect((await app.inject({ method: "PUT", url: "/api/profile", headers: admin, payload: { ...profile, ...patch } })).statusCode).toBe(400);
  });
  it("now=2026-13-45 → 400", async () => {
    expect((await app.inject({ method: "GET", url: "/api/treasury/limit?now=2026-13-45", headers: { cookie } })).statusCode).toBe(400);
  });
  it("chat: mensagem vazia ou longa demais → 400", async () => {
    for (const mensagem of ["", "a".repeat(5000)]) {
      expect((await app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem }, remoteAddress: `10.0.0.${mensagem.length % 200}` })).statusCode).toBe(400);
    }
  });
});

describe("chat pela API", () => {
  it("documento passa pelo pipeline, responde com texto do código e pede confirmação", async () => {
    const r = await app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem: SCENARIOS.CASO_1_SOMA_AUTOCORRECAO.text }, remoteAddress: "10.1.0.1" });
    expect(r.statusCode).toBe(200);
    const body = r.json();
    expect(body.status).toBe("DOCUMENTO");
    expect(body.documento.confirmacao).toBe("PENDENTE");
    expect(body.acoesPropostas[0].runId).toBe(body.documento.runId);
    expect(body.resposta.texto).toContain("Nada foi registrado");
    expect(body.resposta.avisos.join(" ")).not.toMatch(/gravada/);
  });
  it("sem chave, pergunta livre → 503 (a direta, de código, responde sem chave)", async () => {
    const r = await app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem: "posso contratar um funcionário?" }, remoteAddress: "10.1.0.2" });
    expect(r.statusCode).toBe(503);
  });
  it("limite por minuto → 429", async () => {
    const send = () => app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem: "quanto falta pro teto?" }, remoteAddress: "10.9.9.9" });
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await send()).statusCode);
    expect(codes.slice(3)).toEqual([429, 429]);
  });
});

describe("login, sessão e conversas", () => {
  it("senha errada e e-mail inexistente dão a mesma resposta", async () => {
    const a = await login(DEMO_USER.email, "errada", "10.60.0.1");
    const b = await login("ninguem@x.com", "errada", "10.60.0.2");
    expect([a.statusCode, b.statusCode]).toEqual([401, 401]);
    expect(a.json()).toEqual(b.json());
  });
  it("login certo: cookie httpOnly, /me devolve a pessoa, sem a senha", async () => {
    const r = await login(DEMO_USER.email.toUpperCase(), DEMO_USER.password, "10.60.0.3");
    expect(r.statusCode).toBe(200);
    expect(String(r.headers["set-cookie"])).toMatch(/HttpOnly/);
    const me = (await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: cookieOf(r) } })).json();
    expect(me.user).toMatchObject({ email: DEMO_USER.email, nome: "Rafael Souza" });
    expect(JSON.stringify(me)).not.toMatch(/scrypt|password/i);
  });
  it("sair invalida a sessão no servidor", async () => {
    const c = cookieOf(await login(undefined, undefined, "10.60.0.4"));
    await app.inject({ method: "POST", url: "/api/auth/logout", headers: { cookie: c } });
    expect((await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: c } })).statusCode).toBe(401);
  });
  it("tentativas de login têm limite por minuto", async () => {
    const codes = [];
    for (let i = 0; i < 7; i++) codes.push((await login(DEMO_USER.email, "x", "10.61.0.1")).statusCode);
    expect(codes.slice(5)).toEqual([429, 429]);
  });
  it("o chat grava a conversa no banco, e o próximo turno continua nela", async () => {
    const send = (payload: object) => app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload, remoteAddress: "10.62.0.1" });
    const r1 = (await send({ mensagem: SCENARIOS.CASO_1_SOMA_AUTOCORRECAO.text })).json();
    expect(r1.conversationId).toMatch(/^cv_/);
    const list = (await app.inject({ method: "GET", url: "/api/conversations", headers: { cookie } })).json();
    expect(list.map((c: { id: string }) => c.id)).toContain(r1.conversationId);
    const conv = (await app.inject({ method: "GET", url: `/api/conversations/${r1.conversationId}`, headers: { cookie } })).json();
    expect(conv.messages.map((m: { role: string }) => m.role)).toEqual(["user", "assistant"]);
    expect(conv.messages[1].data.status).toBe("DOCUMENTO");
    const runId = r1.acoesPropostas[0].runId;
    const d = await app.inject({ method: "POST", url: `/api/conversations/${r1.conversationId}/messages/${r1.messageId}/decision`, headers: { cookie }, payload: { runId, state: "skipped" } });
    expect(d.statusCode).toBe(200);
    const again = (await app.inject({ method: "GET", url: `/api/conversations/${r1.conversationId}`, headers: { cookie } })).json();
    expect(again.messages[1].decided).toEqual({ [runId]: "skipped" });
  });
  it("uma pessoa não vê nem apaga a conversa de outra", async () => {
    const r1 = (await app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem: SCENARIOS.CASO_1_SOMA_AUTOCORRECAO.text }, remoteAddress: "10.63.0.1" })).json();
    const { AuthService } = await import("../src/services/auth.service.js");
    const c = createContainer(handle.db, TEST_DEPS);
    await new AuthService(c.repos).ensureUser("outra@x.com", "Outra", "senha-da-outra");
    const other = cookieOf(await login("outra@x.com", "senha-da-outra", "10.63.0.2"));
    expect((await app.inject({ method: "GET", url: `/api/conversations/${r1.conversationId}`, headers: { cookie: other } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/conversations", headers: { cookie: other } })).json()).toEqual([]);
    await app.inject({ method: "DELETE", url: `/api/conversations/${r1.conversationId}`, headers: { cookie: other } });
    expect((await app.inject({ method: "GET", url: `/api/conversations/${r1.conversationId}`, headers: { cookie } })).statusCode).toBe(200);
  });
});

describe("dados do MEI por conta", () => {
  it("outra conta não vê, não paga e não confirma nada do MEI da demonstração", async () => {
    const { AuthService } = await import("../src/services/auth.service.js");
    const c = createContainer(handle.db, TEST_DEPS);
    await new AuthService(c.repos).ensureUser("terceira@x.com", "Terceira", "senha-terceira");
    const other = cookieOf(await login("terceira@x.com", "senha-terceira", "10.70.0.1"));
    const demoNotas = (await app.inject({ method: "GET", url: "/api/ledger?ano=2026", headers: { cookie } })).json().notas;
    expect(demoNotas.length).toBeGreaterThan(0);
    expect((await app.inject({ method: "GET", url: "/api/ledger?ano=2026", headers: { cookie: other } })).json().notas).toEqual([]);
    expect((await app.inject({ method: "GET", url: "/api/crm/clients", headers: { cookie: other } })).json()).toEqual([]);
    expect((await app.inject({ method: "GET", url: "/api/profile", headers: { cookie: other } })).json()).toMatchObject({ cnpj: "", incompleto: true });
    const aberta = demoNotas.find((n: { pago: boolean }) => !n.pago);
    expect((await app.inject({ method: "POST", url: `/api/ledger/notas/${aberta.id}/pagar`, headers: { cookie: other } })).statusCode).toBe(404);
    const run = (await app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem: SCENARIOS.CASO_1_SOMA_AUTOCORRECAO.text }, remoteAddress: "10.70.0.2" })).json();
    const runId = run.acoesPropostas[0].runId;
    expect((await app.inject({ method: "POST", url: `/api/runs/${runId}/confirm`, headers: { cookie: other } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/runs", headers: { cookie: other } })).json()).toEqual([]);
    expect((await app.inject({ method: "GET", url: "/api/audit/summary", headers: { cookie: other } })).json().runs).toBe(0);
  });
});
