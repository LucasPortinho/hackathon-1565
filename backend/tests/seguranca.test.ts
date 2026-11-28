// Achados da auditoria: regras sem autenticação, termo que quebrava a análise, entradas inválidas e custo aberto.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { meiLegalBoundaryGuard } from "../src/harness/guards.js";
import { SCENARIOS } from "../src/demo/scenarios.js";

let handle: DbHandle;
let app: FastifyInstance;
const savedKey = process.env.ANTHROPIC_API_KEY;
const admin = { "x-admin-token": "segredo" };

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = createDb("pglite:memory");
  await handle.migrate();
  const c = createContainer(handle.db);
  await seedDefaults(c.repos);
  app = buildApp(c, { adminToken: "segredo", corsOrigins: ["http://localhost:3000"], limits: { perMinute: 3, perDay: 100 } });
  await app.ready();
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

const WRITES: [string, string, object?][] = [
  ["PUT", "/api/config/prompts/system", { value: "x" }], ["PUT", "/api/config/restricted-terms/abc", { active: true }],
  ["PUT", "/api/config/legal-basis/LB_X", { citacao: "Lei falsa", texto: "x" }], ["DELETE", "/api/config/cnaes/4321-5%2F00"],
  ["PUT", "/api/profile", {}], ["PUT", "/api/settings", { chaosCaso1: false }], ["POST", "/api/demo/reset"],
];

describe("escritas exigem token", () => {
  it.each(WRITES)("%s %s sem token → 401", async (method, url, payload) => {
    const r = await app.inject({ method: method as "PUT", url, ...(payload ? { payload } : {}) });
    expect(r.statusCode).toBe(401);
  });
  it("token errado → 401; certo → 200; leitura continua livre", async () => {
    expect((await app.inject({ method: "POST", url: "/api/demo/reset", headers: { "x-admin-token": "outro" } })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/api/demo/reset", headers: admin })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/config" })).statusCode).toBe(200);
  });
  it("variações de caminho não escapam do token", async () => {
    for (const url of ["/api//config/prompts/system", "/api/config/prompts/system/?a=1", "/api/%63onfig/prompts/system"]) {
      expect((await app.inject({ method: "PUT", url, payload: { value: "x" } })).statusCode).not.toBe(200);
    }
  });
  it("sem ADMIN_TOKEN configurado, as escritas ficam desligadas", async () => {
    const c = createContainer(handle.db);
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
    expect((await app.inject({ method: "GET", url: "/api/treasury/limit?now=2026-13-45" })).statusCode).toBe(400);
  });
  it("chat: mensagem vazia ou longa demais → 400", async () => {
    for (const mensagem of ["", "a".repeat(5000)]) {
      expect((await app.inject({ method: "POST", url: "/api/chat", payload: { mensagem }, remoteAddress: `10.0.0.${mensagem.length % 200}` })).statusCode).toBe(400);
    }
  });
});

describe("chat pela API", () => {
  it("documento passa pelo pipeline, responde com texto do código e pede confirmação", async () => {
    const r = await app.inject({ method: "POST", url: "/api/chat", payload: { mensagem: SCENARIOS.CASO_1_SOMA_AUTOCORRECAO.text }, remoteAddress: "10.1.0.1" });
    expect(r.statusCode).toBe(200);
    const body = r.json();
    expect(body.status).toBe("DOCUMENTO");
    expect(body.documento.confirmacao).toBe("PENDENTE");
    expect(body.acoesPropostas[0].runId).toBe(body.documento.runId);
    expect(body.resposta.texto).toContain("Nada foi registrado");
    expect(body.resposta.avisos.join(" ")).toMatch(/demonstração gravada/);
  });
  it("sem chave, pergunta livre → 503", async () => {
    const r = await app.inject({ method: "POST", url: "/api/chat", payload: { mensagem: "quanto falta pro teto?" }, remoteAddress: "10.1.0.2" });
    expect(r.statusCode).toBe(503);
  });
  it("limite por minuto → 429", async () => {
    const send = () => app.inject({ method: "POST", url: "/api/chat", payload: { mensagem: "quanto falta pro teto?" }, remoteAddress: "10.9.9.9" });
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await send()).statusCode);
    expect(codes.slice(3)).toEqual([429, 429]);
  });
});
