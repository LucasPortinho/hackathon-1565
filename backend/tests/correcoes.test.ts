// Correções da revisão: seed em produção, erros 5xx, limites de login/CNPJ, token de reset, checkout simulado,
// fuso, cota de arquivos e de mensagens, cookie malformado, violações de unicidade, idempotência e boas-vindas.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp, trustProxyFromEnv } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { DEMO_USER, seedDefaults } from "../src/db/seed.js";
import { demoPassword } from "../src/defaults/demo.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { isUniqueViolation } from "../src/services/errors.js";
import { IdempotencyCache } from "../src/services/idempotency.js";
import { LOGIN_FAIL_MAX } from "../src/services/auth.service.js";
import type { HttpClient, HttpResult } from "../src/integrations/http.js";
import { scenarioDriver } from "./fixtures/agent.js";

const CNPJ_RIO = "48173629000160";
const ok = (data: unknown): HttpResult => ({ ok: true, data, status: 200, ms: 1, from: "rede" });
const http: HttpClient = {
  async getJson(url) {
    if (url.includes(`/cnpj/v1/${CNPJ_RIO}`)) return ok({ razao_social: "RAFAEL SOUZA INSTALACOES ELETRICAS", nome_fantasia: "", cnae_fiscal: 4321500, cnae_fiscal_descricao: "Instalação",
      data_inicio_atividade: "2022-03-01", municipio: "RIO DE JANEIRO", uf: "RJ", bairro: "BOTAFOGO", opcao_pelo_mei: true, data_opcao_pelo_mei: "2022-03-01", descricao_situacao_cadastral: "ATIVA" });
    return { ok: false, status: 0, ms: 1, from: "rede" };
  },
};

let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
let ip = 0;
const savedKey = process.env.ANTHROPIC_API_KEY;
const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];
const call = (method: string, url: string, cookie?: string, payload?: object) =>
  app.inject({ method: method as "GET", url, headers: cookie ? { cookie } : {}, ...(payload ? { payload } : {}), remoteAddress: `10.95.${Math.floor(++ip / 250)}.${ip % 250}` });

async function conta(email: string, privacidade = true) {
  const r = await call("POST", "/api/auth/signup", undefined, { name: "Ana Lima", email, password: "senha-forte-1" });
  const cookie = cookieOf(r);
  if (privacidade) await call("POST", "/api/account/privacy", cookie, { versao: PRIVACY_VERSION });
  return { cookie, userId: r.json().user.id as string };
}

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  c = createContainer(handle.db, { agentDriver: scenarioDriver, http });
  await seedDefaults(c.repos);
  app = buildApp(c, { adminToken: "t", corsOrigins: [], limits: { perMinute: 10_000, perDay: 10_000 }, loginPerMinute: 10_000, cnpjPerMinute: 3 });
  app.get("/boom", async () => { throw new Error('insert into "clientes" (id) values ($1) -- relation does not exist'); });
  await app.ready();
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe("1. conta da demonstração em produção", () => {
  it("sem DEMO_USER_PASSWORD em produção: sem senha padrão e o seed não cria a conta (avisa no log)", async () => {
    expect(demoPassword({ NODE_ENV: "production" })).toBe("");
    expect(demoPassword({ NODE_ENV: "production", DEMO_USER_PASSWORD: "segredo-de-prod" })).toBe("segredo-de-prod");
    expect(demoPassword({ NODE_ENV: "test" })).toBe("emprio-demo");
    const h = await createDb("pglite:memory");
    try {
      await h.migrate();
      const cc = createContainer(h.db, { agentDriver: scenarioDriver, http });
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("DEMO_USER_PASSWORD", "");
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      await seedDefaults(cc.repos);
      expect(await cc.repos.users.byEmail(DEMO_USER.email)).toBeFalsy();
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/DEMO_USER_PASSWORD/));
      expect((await cc.repos.plans.list()).length).toBeGreaterThan(0); // o catálogo de planos sobe mesmo assim
    } finally { await h.close(); }
  });
});

describe("2. erro 5xx não vaza detalhes", () => {
  it("mensagem genérica, o erro real vai para o log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const r = await app.inject({ method: "GET", url: "/boom" });
    expect(r.statusCode).toBe(500);
    expect(r.json()).toEqual({ error: "INTERNAL", message: "Erro interno. Tente de novo em instantes." });
    expect(r.body).not.toMatch(/insert|clientes|relation/);
    expect(log).toHaveBeenCalled();
  });
});

describe("3. limites de tentativa", () => {
  it("TRUST_PROXY aceita número de proxies", () => {
    expect(trustProxyFromEnv("1")).toBe(1);
    expect(trustProxyFromEnv("2")).toBe(2);
    expect(trustProxyFromEnv("")).toBe(false);
    expect(trustProxyFromEnv(undefined)).toBe(false);
    expect(trustProxyFromEnv("0")).toBe(false);
    expect(trustProxyFromEnv("true")).toBe(false);
  });
  it("5 senhas erradas para o mesmo e-mail (de IPs diferentes) → 429, até com a senha certa; outro e-mail segue", async () => {
    await conta("tranca@x.com");
    await conta("livre@x.com");
    for (let i = 0; i < LOGIN_FAIL_MAX; i++) {
      expect((await call("POST", "/api/auth/login", undefined, { email: "Tranca@x.com", password: "errada-errada" })).statusCode).toBe(401);
    }
    const certa = await call("POST", "/api/auth/login", undefined, { email: "tranca@x.com", password: "senha-forte-1" });
    expect(certa.statusCode).toBe(429);
    expect(certa.json().error).toBe("RATE_LIMITED");
    expect((await call("POST", "/api/auth/login", undefined, { email: "livre@x.com", password: "senha-forte-1" })).statusCode).toBe(200);
  });
  it("login certo zera as falhas; a janela de 15 min libera de novo", async () => {
    await conta("zera@x.com");
    for (let i = 0; i < LOGIN_FAIL_MAX - 1; i++) await call("POST", "/api/auth/login", undefined, { email: "zera@x.com", password: "errada-errada" });
    expect((await call("POST", "/api/auth/login", undefined, { email: "zera@x.com", password: "senha-forte-1" })).statusCode).toBe(200);
    for (let i = 0; i < LOGIN_FAIL_MAX; i++) await call("POST", "/api/auth/login", undefined, { email: "zera@x.com", password: "errada-errada" });
    expect((await call("POST", "/api/auth/login", undefined, { email: "zera@x.com", password: "senha-forte-1" })).statusCode).toBe(429);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 16 * 60_000 });
    expect((await call("POST", "/api/auth/login", undefined, { email: "zera@x.com", password: "senha-forte-1" })).statusCode).toBe(200);
  });
});

describe("4. token de redefinição no log", () => {
  it("fora de produção o link vai ao log; em produção, só o pedido", async () => {
    const { userId } = await conta("log-reset@x.com");
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    await call("POST", "/api/auth/forgot", undefined, { email: "log-reset@x.com" });
    expect(info.mock.calls.flat().join("\n")).toMatch(/redefinir-senha\?token=/);
    info.mockClear();
    vi.stubEnv("NODE_ENV", "production");
    await call("POST", "/api/auth/forgot", undefined, { email: "log-reset@x.com" });
    const linhas = info.mock.calls.flat().join("\n");
    expect(linhas).toContain(`pedido de redefinição para ${userId}`);
    expect(linhas).not.toMatch(/token|redefinir-senha/);
  });
});

describe("5. checkout simulado", () => {
  it("produção sem BILLING_MODE=mock: plano pago → 501 BILLING_UNAVAILABLE; com mock, ou fora de produção, funciona", async () => {
    const { cookie } = await conta("checkout@x.com");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BILLING_MODE", "");
    const r = await call("POST", "/api/subscription", cookie, { plan: "pro" });
    expect(r.statusCode).toBe(501);
    expect(r.json().error).toBe("BILLING_UNAVAILABLE");
    expect((await call("GET", "/api/subscription", cookie)).json().plano.slug).toBe("gratis");
    vi.stubEnv("BILLING_MODE", "mock");
    expect((await call("POST", "/api/subscription", cookie, { plan: "pro" })).json().plano.slug).toBe("pro");
    vi.stubEnv("BILLING_MODE", "");
    expect((await call("POST", "/api/subscription/cancel", cookie)).statusCode).toBe(200); // voltar ao Grátis nunca é bloqueado
    vi.stubEnv("NODE_ENV", "test");
    expect((await call("POST", "/api/subscription", cookie, { plan: "pro" })).json().plano.slug).toBe("pro");
  });
});

describe("6. fuso de São Paulo", () => {
  it("22h do dia 28 em SP (01h UTC do 29) ainda é dia 28 no uso e no mês", async () => {
    const { userId } = await conta("fuso@x.com");
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-01T01:30:00Z") }); // 30/11 22h30 em SP
    const s = await c.services.plans.summary(userId);
    expect(s.uso.dia).toBe("2026-11-30");
    expect(s.uso.mes).toBe("2026-11");
  });
});

describe("7. cota de arquivos reservada antes e devolvida na falha", () => {
  it("pedidos simultâneos não passam do limite (3 no Grátis)", async () => {
    const { userId } = await conta("corrida@x.com");
    const r = await Promise.allSettled(Array.from({ length: 9 }, () => c.services.plans.reserveFile(userId)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(3);
    const rej = r.filter((x): x is PromiseRejectedResult => x.status === "rejected");
    expect(rej.every((x) => x.reason.code === "PLAN_LIMIT" && x.reason.status === 402)).toBe(true);
    expect((await c.services.plans.summary(userId)).uso.arquivosNoMes).toBe(3); // as recusadas devolveram a unidade
  });
  it("leitura que falha devolve a unidade", async () => {
    const { cookie } = await conta("falha-arquivo@x.com");
    const r = await call("POST", "/api/chat", cookie, { mensagem: "do que se trata esse arquivo?", anexo: { kind: "pdf", base64: "AAAA", nome: "x.pdf" } });
    expect(r.statusCode).toBeGreaterThanOrEqual(400);
    expect((await call("GET", "/api/subscription", cookie)).json().uso.arquivosNoMes).toBe(0);
  });
});

describe("8. contador diário de pedidos (anti-abuso) só conta pedido válido", () => {
  it("corpo inválido e falta do aviso de privacidade não contam; pedido válido conta", async () => {
    const sem = await conta("sem-aviso@x.com", false);
    expect((await call("POST", "/api/chat", sem.cookie, { mensagem: "oi" })).statusCode).toBe(403);
    const { cookie } = await conta("conta-msg@x.com");
    expect((await call("POST", "/api/chat", cookie, { mensagem: "" })).statusCode).toBe(400);
    expect((await call("POST", "/api/chat", cookie, {})).statusCode).toBe(400);
    expect((await call("GET", "/api/subscription", cookie)).json().uso.mensagensHoje).toBe(0);
    expect((await call("GET", "/api/subscription", sem.cookie)).json().uso.mensagensHoje).toBe(0);
    await call("POST", "/api/chat", cookie, { mensagem: "quanto falta pro teto?" });
    expect((await call("GET", "/api/subscription", cookie)).json().uso.mensagensHoje).toBe(1);
  });
});

describe("9. cookie malformado", () => {
  it("%-escape inválido → 401, não 500", async () => {
    const r = await call("GET", "/api/auth/me", "emprio_session=%E0%A4%A");
    expect(r.statusCode).toBe(401);
  });
});

describe("10. violação de unicidade", () => {
  it("isUniqueViolation olha o código e a cadeia de cause", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
    expect(isUniqueViolation(Object.assign(new Error("Failed query"), { cause: { code: "23505" } }))).toBe(true);
    expect(isUniqueViolation({ code: "42P01" })).toBe(false);
    expect(isUniqueViolation(new Error("x"))).toBe(false);
  });
  it("cliente duplicado que escapa da checagem (corrida) → 409 CLIENTE_DUPLICADO", async () => {
    const { cookie } = await conta("dup-cliente@x.com");
    const body = { nome: "Maria Souza", documento: "31847592619" };
    expect((await call("POST", "/api/crm/clients", cookie, body)).statusCode).toBe(201);
    vi.spyOn(c.repos.clientes, "list").mockResolvedValueOnce([]); // a checagem prévia não enxerga a outra requisição
    const r = await call("POST", "/api/crm/clients", cookie, { ...body, nome: "Maria S." });
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe("CLIENTE_DUPLICADO");
  });
  it("assinatura concorrente é idempotente: devolve a assinatura atual", async () => {
    const { userId } = await conta("sub-corrida@x.com");
    const real = c.repos.subscriptions.insert.bind(c.repos.subscriptions);
    vi.spyOn(c.repos.subscriptions, "insert").mockImplementationOnce(async (row) => {
      await real({ ...row, planId: "pro" }); // a outra requisição venceu
      throw Object.assign(new Error("Failed query"), { cause: { code: "23505" } });
    });
    const s = await c.services.plans.subscribe(userId, "pro");
    expect(s.plano.slug).toBe("pro");
  });
});

describe("11. idempotência pela chave da proposta", () => {
  it("nota: o mesmo POST com a mesma chave devolve a primeira nota e não duplica", async () => {
    const { cookie, userId } = await conta("idem-nota@x.com");
    await c.repos.profile.upsert(userId, (await c.services.profile.get(userId)) as never);
    const corpo = { dataEmissao: "2026-11-10", tomadorNome: "Padaria X", descricao: "Serviço", valor: 150000, cnae: "4321-5/00", chave: "abc123" };
    const a = await call("POST", "/api/ledger/notas", cookie, corpo);
    expect(a.statusCode).toBe(201);
    const b = await call("POST", "/api/ledger/notas", cookie, corpo);
    expect(b.statusCode).toBe(201);
    expect(b.json().nota.id).toBe(a.json().nota.id);
    expect((await call("GET", "/api/ledger?ano=2026", cookie)).json().notas).toHaveLength(1);
    // Sem chave, o mesmo pedido continua barrado como possível duplicata.
    const { chave: _c, ...semChave } = corpo;
    expect((await call("POST", "/api/ledger/notas", cookie, semChave)).statusCode).toBe(409);
  });
  it("despesa e cliente: idem; a chave é por conta", async () => {
    const { cookie } = await conta("idem-dd@x.com");
    const outra = await conta("idem-outra@x.com");
    const d = { data: "2026-11-05", fornecedorNome: "Loja", descricao: "Material", valor: 5000, chave: "k-desp" };
    const d1 = await call("POST", "/api/ledger/despesas", cookie, d);
    const d2 = await call("POST", "/api/ledger/despesas", cookie, d);
    expect(d2.json().despesa.id).toBe(d1.json().despesa.id);
    const cl = { nome: "Joana Dias", documento: "52998224725", chave: "k-cli" };
    const c1 = await call("POST", "/api/crm/clients", cookie, cl);
    const c2 = await call("POST", "/api/crm/clients", cookie, cl);
    expect(c1.statusCode).toBe(201);
    expect(c2.statusCode).toBe(201);
    expect(c2.json().id).toBe(c1.json().id);
    // Mesma chave em outra conta não devolve o resultado da primeira.
    const o = await call("POST", "/api/ledger/despesas", outra.cookie, d);
    expect(o.json().despesa.id).not.toBe(d1.json().despesa.id);
  });
  it("cache: validade de 24 h, teto por conta, falha não fica guardada, pedidos simultâneos dividem a execução", async () => {
    let t = 0;
    const cache = new IdempotencyCache(1000, 2, () => t);
    let n = 0;
    const fn = async () => ++n;
    expect(await Promise.all([cache.run("u", "s", "k", fn), cache.run("u", "s", "k", fn)])).toEqual([1, 1]);
    t = 1001;
    expect(await cache.run("u", "s", "k", fn)).toBe(2);
    await expect(cache.run("u", "s", "f", async () => { throw new Error("x"); })).rejects.toThrow();
    expect(await cache.run("u", "s", "f", fn)).toBe(3);
    await cache.run("u", "s", "a", fn); await cache.run("u", "s", "b", fn); await cache.run("u", "s", "c", fn); // "k" e "f" saem pelo teto
    expect(await cache.run("u", "s", "k", fn)).toBeGreaterThan(5);
  });
});

describe("12. boas-vindas não sobrescreve o perfil", () => {
  it("mantém Pix, bairro e nome; renova razão social, CNAE e abertura", async () => {
    const { cookie, userId } = await conta("merge@x.com");
    await c.repos.profile.upsert(userId, {
      nome: "Ana do Pix", nomeEmpresarial: "ANTIGA", cnpj: CNPJ_RIO, cnaePrincipal: "0000-0/00", tipoAtividade: "COMERCIO_INDUSTRIA",
      dataAbertura: "2000-01-01", optanteSimeiDesde: "2001-01-01", bairro: "Tijuca", municipio: "Rio de Janeiro", uf: "RJ", chavePix: "ana@pix.com",
    });
    const r = await call("POST", "/api/onboarding", cookie, { cnpj: CNPJ_RIO, tipoAtividade: "SERVICOS" });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ nome: "Ana do Pix", chavePix: "ana@pix.com", bairro: "Tijuca",
      nomeEmpresarial: "RAFAEL SOUZA INSTALACOES ELETRICAS", cnaePrincipal: "4321-5/00", dataAbertura: "2022-03-01", municipio: "Rio de Janeiro" });
  });
});

describe("13. limite da consulta de CNPJ", () => {
  it("passou de 3 por minuto (limite do teste) → 429; por conta", async () => {
    const a = await conta("cnpj-a@x.com");
    const b = await conta("cnpj-b@x.com");
    for (let i = 0; i < 3; i++) expect((await call("GET", `/api/onboarding/cnpj/${CNPJ_RIO}`, a.cookie)).statusCode).toBe(200);
    const r = await call("GET", `/api/onboarding/cnpj/${CNPJ_RIO}`, a.cookie);
    expect(r.statusCode).toBe(429);
    expect(r.json().error).toBe("RATE_LIMITED");
    expect((await call("GET", `/api/onboarding/cnpj/${CNPJ_RIO}`, b.cookie)).statusCode).toBe(200);
  });
});

describe("14. logout público", () => {
  it("sem sessão (expirada) ainda limpa o cookie; com sessão válida apaga a sessão", async () => {
    const sem = await call("POST", "/api/auth/logout");
    expect(sem.statusCode).toBe(200);
    expect(String(sem.headers["set-cookie"])).toMatch(/Max-Age=0/);
    const { cookie } = await conta("sai@x.com");
    expect((await call("GET", "/api/auth/me", cookie)).statusCode).toBe(200);
    expect((await call("POST", "/api/auth/logout", cookie)).statusCode).toBe(200);
    expect((await call("GET", "/api/auth/me", cookie)).statusCode).toBe(401);
  });
});
