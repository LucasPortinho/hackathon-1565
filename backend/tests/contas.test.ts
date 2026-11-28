// Conta de verdade: cadastro, recuperação de senha, boas-vindas com CNPJ, data real e Selic do dia.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { SETTINGS_DEFAULTS } from "../src/defaults/settings.js";
import { todaySP } from "../src/services/clock.js";
import type { HttpClient, HttpResult } from "../src/integrations/http.js";
import { scenarioDriver } from "./fixtures/agent.js";

const CNPJ_RIO = "48173629000160";      // válido
const CNPJ_SP = "33000167000101";       // válido
const CNPJ_NAO_EXISTE = "11222333000181";
const CNPJ_SEM_REDE = "11444777000161";

let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
let ip = 0;
let selicDown = false;
const calls: string[] = [];
const savedKey = process.env.ANTHROPIC_API_KEY;
const ok = (data: unknown): HttpResult => ({ ok: true, data, status: 200, ms: 1, from: "rede" });
const http: HttpClient = {
  async getJson(url) {
    calls.push(url);
    if (url.includes(`/cnpj/v1/${CNPJ_RIO}`)) return ok({ razao_social: "RAFAEL SOUZA INSTALACOES ELETRICAS", nome_fantasia: "", cnae_fiscal: 4321500, cnae_fiscal_descricao: "Instalação e manutenção elétrica",
      data_inicio_atividade: "2022-03-01", municipio: "RIO DE JANEIRO", uf: "RJ", bairro: "BOTAFOGO", opcao_pelo_mei: true, data_opcao_pelo_mei: "2022-03-01", descricao_situacao_cadastral: "ATIVA" });
    if (url.includes(`/cnpj/v1/${CNPJ_SP}`)) return ok({ razao_social: "OUTRA EMPRESA", cnae_fiscal: 4321500, municipio: "SAO PAULO", uf: "SP", opcao_pelo_mei: false, data_inicio_atividade: "2020-01-01", descricao_situacao_cadastral: "ATIVA" });
    if (url.includes(CNPJ_NAO_EXISTE)) return { ok: false, status: 404, ms: 1, from: "rede" };
    if (url.includes("bcb.gov.br") && !selicDown) return ok([{ data: "05/11/2026", valor: "14.25" }]);
    return { ok: false, status: 0, ms: 1, from: "rede" };
  },
};
const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];
const post = (url: string, payload?: object, cookie?: string) =>
  app.inject({ method: "POST", url, ...(payload ? { payload } : {}), headers: cookie ? { cookie } : {}, remoteAddress: `10.90.1.${++ip % 250}` });
const get = (url: string, cookie: string) => app.inject({ method: "GET", url, headers: { cookie }, remoteAddress: `10.90.2.${++ip % 250}` });

async function novaConta(email: string, password = "senha-forte-1") {
  const r = await post("/api/auth/signup", { name: "Ana Lima", email, password });
  const cookie = cookieOf(r);
  await post("/api/account/privacy", { versao: PRIVACY_VERSION }, cookie);
  return { r, cookie };
}

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  c = createContainer(handle.db, { agentDriver: scenarioDriver, http });
  await seedDefaults(c.repos);
  app = buildApp(c, { adminToken: "t", corsOrigins: [], limits: { perMinute: 1000, perDay: 1000 }, loginPerMinute: 1000 });
  await app.ready();
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

describe("data real", () => {
  it("sem data simulada: o padrão é null e o app usa hoje em São Paulo", async () => {
    expect(SETTINGS_DEFAULTS).toMatchObject({ demoNow: null, selicAnual: null });
    expect((await c.services.settings.get()).demoNow).toBeNull();
    const { cookie } = await novaConta("data@x.com");
    expect((await get("/api/treasury/limit", cookie)).json().ano).toBe(Number(todaySP().slice(0, 4)));
  });
  it("?now= só vale com o token de administração", async () => {
    const { cookie } = await novaConta("now@x.com");
    expect((await get("/api/treasury/limit?now=2020-06-01", cookie)).json().ano).toBe(Number(todaySP().slice(0, 4)));
    const admin = await app.inject({ method: "GET", url: "/api/treasury/limit?now=2020-06-01", headers: { "x-admin-token": "t" } });
    expect(admin.json().ano).toBe(2020);
  });
});

describe("cadastro", () => {
  it("cria a conta vazia, no Grátis, já logada e com boas-vindas pendentes", async () => {
    const { r, cookie } = await novaConta("Nova@X.com");
    expect(r.statusCode).toBe(201);
    expect(r.json().user).toMatchObject({ email: "nova@x.com", nome: "Ana Lima" });
    expect(String(r.headers["set-cookie"])).toMatch(/emprio_session=.+HttpOnly/);
    expect((await get("/api/auth/me", cookie)).json()).toMatchObject({ user: { email: "nova@x.com" }, needsOnboarding: true });
    expect((await get("/api/ledger", cookie)).json()).toMatchObject({ notas: [], despesas: [] });
    expect(await get("/api/crm/clients", cookie).then((x) => x.json())).toEqual([]);
    expect((await get("/api/subscription", cookie)).json().plano.slug).toBe("gratis");
    // Sem perfil ainda: as telas recebem um perfil vazio, marcado como incompleto.
    expect((await get("/api/profile", cookie)).json()).toMatchObject({ cnpj: "", incompleto: true, nome: "Ana Lima" });
    expect((await get("/api/treasury/limit", cookie)).statusCode).toBe(200);
  });
  it("e-mail repetido → 409 EMAIL_TAKEN; senha curta e e-mail inválido → 400", async () => {
    await novaConta("repetido@x.com");
    const dup = await post("/api/auth/signup", { name: "Outra", email: "REPETIDO@x.com", password: "senha-forte-2" });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error).toBe("EMAIL_TAKEN");
    const curta = await post("/api/auth/signup", { name: "Ana", email: "curta@x.com", password: "1234567" });
    expect(curta.statusCode).toBe(400);
    expect(curta.json()).toMatchObject({ error: "BAD_REQUEST", message: expect.stringMatching(/8 caracteres/) });
    expect((await post("/api/auth/signup", { name: "Ana", email: "nao-e-email", password: "senha-forte-1" })).statusCode).toBe(400);
  });
  it("o cadastro tem o mesmo limite por minuto do login", async () => {
    const limited = buildApp(c, { adminToken: "t", corsOrigins: [], loginPerMinute: 2 });
    await limited.ready();
    const s = (n: number) => limited.inject({ method: "POST", url: "/api/auth/signup", payload: { name: "X Y", email: `lim${n}@x.com`, password: "senha-forte-1" }, remoteAddress: "10.99.0.1" });
    await s(1); await s(2);
    expect((await s(3)).statusCode).toBe(429);
    await limited.close();
  });
});

describe("recuperação de senha", () => {
  it("esqueci → 204 (com ou sem conta) e link no log; redefinir → 204, derruba as sessões, link vale uma vez", async () => {
    const { cookie } = await novaConta("esqueci@x.com", "senha-antiga-1");
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    expect((await post("/api/auth/forgot", { email: "ninguem@x.com" })).statusCode).toBe(204);
    expect(log).not.toHaveBeenCalled();
    const f = await post("/api/auth/forgot", { email: "ESQUECI@x.com" });
    expect(f.statusCode).toBe(204);
    const line = String(log.mock.calls[0]?.[0]);
    log.mockRestore();
    expect(line).toMatch(/http:\/\/localhost:3000\/redefinir-senha\?token=/);
    const token = new URL(line.slice(line.indexOf("http"))).searchParams.get("token")!;

    expect((await post("/api/auth/reset", { token, password: "curta" })).statusCode).toBe(400);
    const r = await post("/api/auth/reset", { token, password: "senha-nova-123" });
    expect(r.statusCode).toBe(204);
    expect((await get("/api/auth/me", cookie)).statusCode).toBe(401); // a sessão antiga caiu
    const again = await post("/api/auth/reset", { token, password: "outra-senha-123" });
    expect(again.statusCode).toBe(400);
    expect(again.json().error).toBe("INVALID_TOKEN");
    expect((await post("/api/auth/login", { email: "esqueci@x.com", password: "senha-antiga-1" })).statusCode).toBe(401);
    expect((await post("/api/auth/login", { email: "esqueci@x.com", password: "senha-nova-123" })).statusCode).toBe(200);
  });
  it("link vencido (mais de 30 min) não vale, e um pedido novo invalida o anterior", async () => {
    await novaConta("vence@x.com");
    const r1 = (await c.services.auth.forgot("vence@x.com"))!;
    const r2 = (await c.services.auth.forgot("vence@x.com"))!;
    expect((await post("/api/auth/reset", { token: r1.token, password: "senha-nova-123" })).json().error).toBe("INVALID_TOKEN");
    const later = new (c.services.auth.constructor as new (...a: unknown[]) => typeof c.services.auth)(c.repos, () => new Date(Date.now() + 31 * 60_000));
    await expect(later.reset(r2.token, "senha-nova-123")).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    expect((await post("/api/auth/reset", { token: "x".repeat(40), password: "senha-nova-123" })).json().error).toBe("INVALID_TOKEN");
  });
});

describe("boas-vindas com CNPJ", () => {
  it("consulta o CNPJ: dados no formato da tela", async () => {
    const { cookie } = await novaConta("cnpj@x.com");
    const r = await get(`/api/onboarding/cnpj/${CNPJ_RIO}`, cookie);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ cnpj: CNPJ_RIO, razaoSocial: "RAFAEL SOUZA INSTALACOES ELETRICAS", nomeFantasia: null,
      cnaePrincipal: { codigo: "4321-5/00", descricao: "Instalação e manutenção elétrica" }, abertura: "2022-03-01", municipio: "RIO DE JANEIRO", uf: "RJ", simei: true, situacao: "ATIVA" });
  });
  it("fora do Rio → 422 com os dados; inexistente → 404; base fora do ar → 503; inválido → 400; sem sessão → 401", async () => {
    const { cookie } = await novaConta("erros-cnpj@x.com");
    const sp = await get(`/api/onboarding/cnpj/${CNPJ_SP}`, cookie);
    expect(sp.statusCode).toBe(422);
    expect(sp.json()).toMatchObject({ error: "FORA_DO_RIO", dados: { municipio: "SAO PAULO", uf: "SP", simei: false } });
    expect((await get(`/api/onboarding/cnpj/${CNPJ_NAO_EXISTE}`, cookie)).json().error).toBe("CNPJ_NOT_FOUND");
    expect((await get(`/api/onboarding/cnpj/${CNPJ_SEM_REDE}`, cookie)).json().error).toBe("LOOKUP_UNAVAILABLE");
    expect((await get("/api/onboarding/cnpj/48173629000161", cookie)).statusCode).toBe(400);
    expect((await app.inject({ method: "GET", url: `/api/onboarding/cnpj/${CNPJ_RIO}` })).statusCode).toBe(401);
  });
  it("confirmar busca o CNPJ de novo no servidor e salva o perfil", async () => {
    const { cookie } = await novaConta("confirma@x.com");
    const antes = calls.length;
    const r = await post("/api/onboarding", { cnpj: "48.173.629/0001-60", tipoAtividade: "SERVICOS", nome: "Ana L." }, cookie);
    expect(r.statusCode).toBe(200);
    expect(calls.slice(antes).some((u) => u.includes(CNPJ_RIO))).toBe(true);
    expect(r.json()).toMatchObject({ nome: "Ana L.", nomeEmpresarial: "RAFAEL SOUZA INSTALACOES ELETRICAS", cnpj: CNPJ_RIO, cnaePrincipal: "4321-5/00",
      dataAbertura: "2022-03-01", optanteSimeiDesde: "2022-03-01", bairro: "BOTAFOGO", municipio: "Rio de Janeiro", uf: "RJ" });
    expect((await get("/api/auth/me", cookie)).json().needsOnboarding).toBe(false);
    expect((await get("/api/profile", cookie)).json().incompleto).toBeUndefined();
    expect((await post("/api/onboarding", { cnpj: CNPJ_SP, tipoAtividade: "SERVICOS" }, cookie)).statusCode).toBe(422);
    expect((await post("/api/onboarding", { cnpj: CNPJ_RIO, tipoAtividade: "OUTRO" }, cookie)).statusCode).toBe(400);
  });
  it("pular: needsOnboarding vira false e o perfil continua vazio", async () => {
    const { cookie } = await novaConta("pula@x.com");
    expect((await post("/api/onboarding/pular", undefined, cookie)).json()).toEqual({ ok: true });
    expect((await get("/api/auth/me", cookie)).json().needsOnboarding).toBe(false);
    expect((await get("/api/profile", cookie)).json()).toMatchObject({ cnpj: "", incompleto: true });
    // Sem CNPJ, não há como saber desde quando há DAS: nenhum mês aparece atrasado e não há alerta de DAS.
    expect((await get("/api/das", cookie)).json().every((d: { situacao: string }) => d.situacao === "NAO_SE_APLICA")).toBe(true);
    expect((await get("/api/alertas", cookie)).json().filter((a: { chave: string }) => a.chave.startsWith("DAS"))).toEqual([]);
  });
  it("a conta da demonstração já tem perfil (não passa pelas boas-vindas)", async () => {
    const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "rafael@emprio.demo", password: "emprio-demo" }, remoteAddress: "10.90.9.1" });
    expect((await get("/api/auth/me", cookieOf(r))).json().needsOnboarding).toBe(false);
  });
});

describe("Selic do dia nas telas", () => {
  it("usa a taxa do Banco Central, com data e fonte; a taxa escolhida em Conta vence", async () => {
    const { cookie } = await novaConta("selic@x.com");
    await post("/api/subscription", { plan: "pro" }, cookie);
    const s = (await get("/api/treasury/selic", cookie)).json();
    expect(s.taxa).toEqual({ anual: 0.1425, data: "2026-11-05", fonte: "Banco Central", reserva: false, escolhida: false });
    expect(s.selicAnual).toBe(0.1425);
    await app.inject({ method: "PUT", url: "/api/settings", headers: { cookie }, payload: { selicAnual: 0.12 } });
    expect((await get("/api/treasury/selic", cookie)).json().taxa).toMatchObject({ anual: 0.12, fonte: "escolhida por você", escolhida: true });
    await app.inject({ method: "PUT", url: "/api/settings", headers: { cookie }, payload: { selicAnual: null } });
    expect((await get("/api/treasury/selic", cookie)).json().taxa.escolhida).toBe(false);
  });
  it("guarda a taxa em cache; sem fonte ao vivo, usa a reserva e avisa", async () => {
    const now = todaySP();
    const antes = calls.filter((u) => u.includes("bcb")).length;
    await c.services.treasury.selicHoje(now);
    await c.services.treasury.selicHoje(now);
    expect(calls.filter((u) => u.includes("bcb")).length - antes).toBeLessThanOrEqual(1);
    selicDown = true;
    const fresh = createContainer(handle.db, { http });
    const t = await fresh.services.treasury.selicHoje(now);
    expect(t).toMatchObject({ reserva: true, fonte: "valor de reserva do Emprio", anual: 0.1375 });
    selicDown = false;
  });
});
