// Cota diária por conta, no banco (SPEC Parte II, S4 e CA-ISO-5): uma pessoa não esgota a cota das outras.
import { afterAll, beforeAll, expect, it } from "vitest";
import { TEST_DEPS, TEST_NOW } from "./fixtures/agent.js";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { AuthService } from "../src/services/auth.service.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { DEMO_PROFILE } from "../src/defaults/demo.js";

let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
const savedKey = process.env.ANTHROPIC_API_KEY;

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  c = createContainer(handle.db, TEST_DEPS);
  await seedDefaults(c.repos);
  await c.services.settings.update({ demoNow: TEST_NOW });
  app = buildApp(c, { adminToken: "segredo", corsOrigins: [], limits: { perMinute: 1000, perDay: 2 }, loginPerMinute: 1000 });
  await app.ready();
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

async function conta(email: string) {
  await new AuthService(c.repos).ensureUser(email, "P", "senha-forte-1");
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "senha-forte-1" } });
  const cookie = String(r.headers["set-cookie"]).split(";")[0];
  await c.repos.profile.upsert(r.json().user.id, DEMO_PROFILE);
  await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } });
  return cookie;
}
// Pergunta sem chave da Anthropic: 503, mas conta na cota (a rota gasta a chave quando há uma).
const send = (cookie: string) => app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem: "quanto falta pro teto?" } });

it("a 3ª chamada do dia da conta A → 429; a conta B continua", async () => {
  const a = await conta("a@x.com");
  const b = await conta("b@x.com");
  expect((await send(a)).statusCode).not.toBe(429);
  expect((await send(a)).statusCode).not.toBe(429);
  const third = await send(a);
  expect(third.statusCode).toBe(429);
  expect(third.json().message).toMatch(/limite de pedidos de hoje/);
  expect((await send(b)).statusCode).not.toBe(429);
  // Outra instância da API, mesmo banco: a cota continua valendo.
  const app2 = buildApp(c, { adminToken: "segredo", corsOrigins: [], limits: { perMinute: 1000, perDay: 2 } });
  await app2.ready();
  expect((await app2.inject({ method: "POST", url: "/api/chat", headers: { cookie: a }, payload: { mensagem: "oi" } })).statusCode).toBe(429);
  await app2.close();
});

it("preferências de reserva são da conta: A muda, B não vê a mudança", async () => {
  const a = await conta("pref-a@x.com");
  const b = await conta("pref-b@x.com");
  const put = await app.inject({ method: "PUT", url: "/api/settings", headers: { cookie: a }, payload: { pctPoupanca: 0.3 } });
  expect(put.json().pctPoupanca).toBe(0.3);
  expect((await app.inject({ method: "GET", url: "/api/settings", headers: { cookie: b } })).json().pctPoupanca).toBe(0.1);
  expect((await app.inject({ method: "GET", url: "/api/settings", headers: { cookie: a } })).json().pctPoupanca).toBe(0.3);
  // demoNow continua global e só com o token.
  expect((await app.inject({ method: "PUT", url: "/api/settings", headers: { cookie: a }, payload: { demoNow: "2026-01-01" } })).statusCode).toBe(401);
});

it("apagar a conta leva as preferências dela, e só as dela", async () => {
  const a = await conta("del-a@x.com");
  const b = await conta("del-b@x.com");
  await app.inject({ method: "PUT", url: "/api/settings", headers: { cookie: a }, payload: { selicAnual: 0.12 } });
  await app.inject({ method: "PUT", url: "/api/settings", headers: { cookie: b }, payload: { selicAnual: 0.11 } });
  const idA = (await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: a } })).json().user.id as string;
  expect(await c.repos.config.get(`user.${idA}.setting.selicAnual`)).toBe(0.12);
  expect((await app.inject({ method: "DELETE", url: "/api/account", headers: { cookie: a }, payload: { password: "senha-forte-1", confirmacao: "APAGAR" } })).statusCode).toBe(200);
  expect(await c.repos.config.get(`user.${idA}.setting.selicAnual`)).toBeUndefined();
  expect((await app.inject({ method: "GET", url: "/api/settings", headers: { cookie: b } })).json().selicAnual).toBe(0.11);
});
