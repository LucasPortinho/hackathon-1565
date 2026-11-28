// Planos e assinatura simulada (sem pagamento): catálogo público, troca de plano, cotas e recursos do Pro.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DEPS, TEST_NOW } from "./fixtures/agent.js";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { DEMO_USER, seedDefaults } from "../src/db/seed.js";
import { AuthService } from "../src/services/auth.service.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { PLAN_DEFAULTS } from "../src/defaults/plans.js";
import { redactRun } from "../src/services/plan.service.js";
import { describeRun, isArquivoLido } from "../src/chat/service.js";
import { chatToolByName } from "../src/chat/tools/index.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { createHttpClient } from "../src/integrations/http.js";
import { SCENARIOS } from "./fixtures/scenarios.js";
import type { ChatToolContext } from "../src/chat/types.js";

let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
let ip = 0;
const savedKey = process.env.ANTHROPIC_API_KEY;
const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];

async function conta(email: string) {
  await new AuthService(c.repos).ensureUser(email, "Pessoa", "senha-forte-1");
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "senha-forte-1" }, remoteAddress: `10.80.0.${++ip}` });
  const cookie = cookieOf(r);
  const userId = r.json().user.id as string;
  await c.repos.profile.upsert(userId, DEMO_PROFILE);
  await c.repos.ledger.insertNotas(userId, buildDemoLedger().notas.map((n) => ({ ...n, id: `${n.id}-${userId}` })));
  await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } });
  return { cookie, userId };
}
const api = (cookie: string, method: string, url: string, payload?: object) =>
  app.inject({ method: method as "GET", url, headers: { cookie }, ...(payload ? { payload } : {}), remoteAddress: `10.81.0.${++ip % 250}` });

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = createDb("pglite:memory");
  await handle.migrate();
  c = createContainer(handle.db, TEST_DEPS);
  await seedDefaults(c.repos);
  await c.services.settings.update({ demoNow: TEST_NOW });
  app = buildApp(c, { adminToken: "t", corsOrigins: [], limits: { perMinute: 10_000, perDay: 1000 }, loginPerMinute: 1000 });
  await app.ready();
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

describe("catálogo", () => {
  it("GET /api/plans é público e vem no formato da landing", async () => {
    const r = await app.inject({ method: "GET", url: "/api/plans" });
    expect(r.statusCode).toBe(200);
    const [gratis, pro] = r.json();
    expect(gratis).toMatchObject({ slug: "gratis", name: "Grátis", price: "R$ 0", per: "para sempre", priceCents: 0,
      limits: { mensagensPorDia: 20, arquivosPorMes: 5, cobrancaWhatsapp: false, minutas: false, reservaSelic: false } });
    expect(gratis.features).toContain("Leitura de 5 arquivos por mês");
    expect(pro).toMatchObject({ slug: "pro", price: "R$ 19,90", per: "por mês", priceCents: 1990, interval: "month",
      limits: { mensagensPorDia: 300, arquivosPorMes: null, cobrancaWhatsapp: true, minutas: true, reservaSelic: true } });
  });
  it("o seed é idempotente e põe a demonstração no Pro", async () => {
    await seedDefaults(c.repos);
    expect(await c.repos.plans.list()).toHaveLength(PLAN_DEFAULTS.length);
    const demo = (await new AuthService(c.repos).demoUser())!;
    expect((await c.repos.subscriptions.history(demo.id)).map((s) => [s.planId, s.status])).toEqual([["pro", "ACTIVE"]]);
  });
});

describe("assinatura (checkout simulado)", () => {
  it("sem sessão: 401", async () => {
    expect((await app.inject({ method: "GET", url: "/api/subscription" })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/api/subscription", payload: { plan: "pro" } })).statusCode).toBe(401);
  });

  it("conta nova está no Grátis; assina o Pro na hora; cancela e volta ao Grátis", async () => {
    const { cookie, userId } = await conta("assina@x.com");
    const antes = (await api(cookie, "GET", "/api/subscription")).json();
    expect(antes).toMatchObject({ plano: { slug: "gratis" }, assinatura: null, uso: { mensagensHoje: 0, mensagensPorDia: 20, arquivosNoMes: 0, arquivosPorMes: 5 } });

    const pro = await api(cookie, "POST", "/api/subscription", { plan: "pro" });
    expect(pro.statusCode).toBe(200);
    expect(pro.json()).toMatchObject({ plano: { slug: "pro" }, assinatura: { status: "ACTIVE", provider: "mock" }, uso: { mensagensPorDia: 300, arquivosPorMes: null } });
    const dias = (new Date(pro.json().assinatura.renovaEm).getTime() - Date.now()) / 86_400_000;
    expect(dias).toBeGreaterThan(27);
    expect(dias).toBeLessThan(32);
    // Assinar de novo o mesmo plano não cria outra assinatura.
    await api(cookie, "POST", "/api/subscription", { plan: "pro" });
    expect((await c.repos.subscriptions.history(userId)).filter((s) => s.status === "ACTIVE")).toHaveLength(1);

    expect((await api(cookie, "POST", "/api/subscription", { plan: "ouro" })).statusCode).toBe(404);
    expect((await api(cookie, "POST", "/api/subscription", { plano: "pro" })).statusCode).toBe(400);

    const cancel = await api(cookie, "POST", "/api/subscription/cancel");
    expect(cancel.json()).toMatchObject({ plano: { slug: "gratis" }, assinatura: { status: "ACTIVE", renovaEm: null } });
    expect((await api(cookie, "POST", "/api/subscription/cancel")).statusCode).toBe(409);
    const hist = await c.repos.subscriptions.history(userId);
    expect(hist.map((s) => [s.planId, s.status])).toEqual([["gratis", "ACTIVE"], ["pro", "CANCELED"]]);
    expect(hist[1].canceledAt).toBeInstanceOf(Date);

    // A exportação (LGPD) traz o histórico de assinaturas e continua no Grátis.
    const exp = await api(cookie, "GET", "/api/account/export");
    expect(exp.statusCode).toBe(200);
    expect(exp.json().assinaturas).toHaveLength(2);
  });

  it("período vencido se renova sozinho (sem cobrança nesta versão)", async () => {
    const { cookie, userId } = await conta("renova@x.com");
    await api(cookie, "POST", "/api/subscription", { plan: "pro" });
    const sub = (await c.repos.subscriptions.active(userId))!;
    await c.repos.subscriptions.setPeriodEnd(sub.id, new Date(Date.now() - 86_400_000));
    const r = (await api(cookie, "GET", "/api/subscription")).json();
    expect(r.plano.slug).toBe("pro");
    expect(new Date(r.assinatura.renovaEm).getTime()).toBeGreaterThan(Date.now());
  });
});

describe("recursos do Pro", () => {
  it("Grátis: cobrança, reserva na Selic e aporte → 402 PLAN_REQUIRED; Pro: liberado", async () => {
    const { cookie } = await conta("recursos@x.com");
    const cob = await api(cookie, "GET", "/api/crm/clients/53729061000150/cobranca?now=2026-11-28");
    expect(cob.statusCode).toBe(402);
    expect(cob.json()).toMatchObject({ error: "PLAN_REQUIRED", recurso: "cobrancaWhatsapp", plano: "pro", message: expect.stringMatching(/faz parte do Pro/) });
    expect((await api(cookie, "GET", "/api/treasury/selic")).json().error).toBe("PLAN_REQUIRED");
    expect((await api(cookie, "GET", "/api/treasury/aporte")).json().error).toBe("PLAN_REQUIRED");
    // O que é do Grátis continua: teto, DAS, alertas, clientes, lançamentos e exportação.
    for (const url of ["/api/treasury/limit", "/api/das", "/api/alertas", "/api/crm/clients", "/api/ledger", "/api/account/export"]) {
      expect((await api(cookie, "GET", url)).statusCode, url).toBe(200);
    }
    expect((await api(cookie, "POST", "/api/crm/clients", { nome: "Cliente Grátis" })).statusCode).toBe(201);

    await api(cookie, "POST", "/api/subscription", { plan: "pro" });
    expect((await api(cookie, "GET", "/api/crm/clients/53729061000150/cobranca?now=2026-11-28")).statusCode).toBe(200);
    expect((await api(cookie, "GET", "/api/treasury/selic")).statusCode).toBe(200);
  });

  it("minuta de contestação: no Grátis sai o texto, fica o prazo; no Pro volta inteira", async () => {
    // Pedido só com o token: age como a conta da demonstração, que começa no Pro; volta ao Grátis para a trava.
    await app.inject({ method: "POST", url: "/api/subscription/cancel", headers: { "x-admin-token": "t" } });
    const r = await app.inject({ method: "POST", url: "/api/agent", headers: { "x-admin-token": "t" },
      payload: { input: { kind: "text", text: SCENARIOS.CASO_2_DEFESA_ISS.text }, now: "2026-11-28" } });
    const body = r.json();
    expect(body.deliverable.kind).toBe("PETICAO_ADMINISTRATIVA");
    expect(body.deliverable.textoCopiavel).toBe("");
    expect(body.deliverable.bloqueadoPlano.recurso).toBe("minutas");
    expect(body.deliverable.peticao.prazo.dataLimite).toBeTruthy();
    const get = (await app.inject({ method: "GET", url: `/api/runs/${body.runId}`, headers: { "x-admin-token": "t" } })).json();
    expect(get.deliverable.textoCopiavel).toBe("");
    await app.inject({ method: "POST", url: "/api/subscription", headers: { "x-admin-token": "t" }, payload: { plan: "pro" } });
    const full = (await app.inject({ method: "GET", url: `/api/runs/${body.runId}`, headers: { "x-admin-token": "t" } })).json();
    expect(full.deliverable.textoCopiavel.length).toBeGreaterThan(100);
    await app.inject({ method: "POST", url: "/api/subscription/cancel", headers: { "x-admin-token": "t" } });
  });

  it("redactRun e describeRun", () => {
    const run = { deliverable: { kind: "PETICAO_ADMINISTRATIVA", textoCopiavel: "minuta", peticao: { dosFatos: "x", prazo: { diasRestantes: 3 }, instrucoesProtocolo: ["a"], rodape: "r" } } };
    expect(redactRun(run, { minutas: true })).toBe(run);
    expect(redactRun(run, undefined)).toBe(run);
    expect(redactRun(run, { minutas: false }).deliverable).toMatchObject({ textoCopiavel: "", peticao: { dosFatos: "", prazo: { diasRestantes: 3 } } });
    const d = describeRun({ ...run, possivelDuplicata: null, status: "COMPLETED" } as never, { minutas: false });
    expect(d.text).toMatch(/^Li a notificação\. /);
    expect(d.avisos.join(" ")).toMatch(/faz parte do Pro/);
  });
});

describe("cotas do plano", () => {
  it("Grátis: a 21ª mensagem do dia → 402 PLAN_LIMIT; outra conta continua", async () => {
    const a = await conta("cota-a@x.com");
    const b = await conta("cota-b@x.com");
    const send = (cookie: string) => api(cookie, "POST", "/api/chat", { mensagem: "quanto falta pro teto?" });
    for (let i = 0; i < 20; i++) expect((await send(a.cookie)).statusCode).not.toBe(402);
    const r = await send(a.cookie);
    expect(r.statusCode).toBe(402);
    expect(r.json()).toMatchObject({ error: "PLAN_LIMIT", recurso: "mensagens", limite: 20, message: expect.stringMatching(/20 mensagens de hoje do plano Grátis/) });
    expect((await send(b.cookie)).statusCode).not.toBe(402);
    expect((await api(a.cookie, "GET", "/api/subscription")).json().uso.mensagensHoje).toBe(20);
    // Assinou o Pro: volta a conversar na hora.
    await api(a.cookie, "POST", "/api/subscription", { plan: "pro" });
    expect((await send(a.cookie)).statusCode).not.toBe(402);
  });

  it("Grátis: depois de 5 arquivos no mês, o 6º → 402 PLAN_LIMIT; texto colado não conta", async () => {
    const { cookie, userId } = await conta("arquivos@x.com");
    const mes = new Date().toISOString().slice(0, 7);
    for (let i = 0; i < 5; i++) await c.repos.monthlyUsage.hit(userId, mes, "arquivos");
    const foto = await api(cookie, "POST", "/api/chat", { mensagem: "o que diz esse recibo?", anexo: { kind: "image", mediaType: "image/png", base64: "iVBORw0KGgo=" } });
    expect(foto.statusCode).toBe(402);
    expect(foto.json()).toMatchObject({ error: "PLAN_LIMIT", recurso: "arquivos", limite: 5, usados: 5 });
    const pdf = await api(cookie, "POST", "/api/agent", { input: { kind: "pdf", base64: "JVBERi0=" } });
    expect(pdf.statusCode).toBe(402);
    const texto = await api(cookie, "POST", "/api/chat", { mensagem: "o que é isso?", anexo: { kind: "text", texto: "um texto qualquer" } });
    expect(texto.statusCode).not.toBe(402);
    expect((await api(cookie, "GET", "/api/subscription")).json().uso).toMatchObject({ arquivosNoMes: 5, arquivosPorMes: 5 });
    await api(cookie, "POST", "/api/subscription", { plan: "pro" });
    const pro = await api(cookie, "POST", "/api/chat", { mensagem: "o que diz esse recibo?", anexo: { kind: "image", mediaType: "image/png", base64: "iVBORw0KGgo=" } });
    expect(pro.statusCode).not.toBe(402);
  });

  it("o que conta como arquivo lido", () => {
    expect(isArquivoLido({ anexo: { kind: "image", mediaType: "image/png", base64: "x" } })).toBe(true);
    expect(isArquivoLido({ anexo: { kind: "pdf", base64: "x" } })).toBe(true);
    expect(isArquivoLido({ anexo: { kind: "file", nome: "planilha.xlsx", base64: "x" } })).toBe(true);
    expect(isArquivoLido({ anexo: { kind: "file", nome: "nota.XML", base64: "x" } })).toBe(false);
    expect(isArquivoLido({ anexo: { kind: "xml", texto: "<x/>" } })).toBe(false);
    expect(isArquivoLido({ anexo: { kind: "text", texto: "x" } })).toBe(false);
    expect(isArquivoLido({})).toBe(false);
  });
});

describe("chat: recurso fora do plano vira um trecho pronto", () => {
  const free = PLAN_DEFAULTS[0].features;
  const ctx = (plano?: typeof free): ChatToolContext => ({ now: "2026-11-28", profile: DEMO_PROFILE, ledger: buildDemoLedger(), rules: defaultRules(),
    http: createHttpClient(async () => { throw new Error("sem rede"); }), plano });
  it("preparar_cobranca e simular_reserva no Grátis não preparam nada", async () => {
    for (const [name, input] of [["preparar_cobranca", { cliente: "Academia" }], ["simular_reserva", {}]] as const) {
      const r = await chatToolByName(name)!.run(input, ctx(free));
      expect(r.ok, name).toBe(true);
      expect(r.canonicos?.[0]).toMatchObject({ id: "PLANO_PRO", fonteId: "PLANO", texto: expect.stringMatching(/faz(em)? parte do Pro/) });
      expect(r.sources.map((s) => s.id)).toEqual(["PLANO"]);
      expect(r.facts).toEqual([]);
    }
    expect((await chatToolByName("preparar_cobranca")!.run({ cliente: "Academia" }, ctx(PLAN_DEFAULTS[1].features))).dados.mensagem).toBeTruthy();
  });
});

describe("conta da demonstração", () => {
  it("login real da demonstração vê o próprio plano", async () => {
    const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: DEMO_USER.email, password: DEMO_USER.password }, remoteAddress: "10.82.0.1" });
    const s = (await app.inject({ method: "GET", url: "/api/subscription", headers: { cookie: cookieOf(r) } })).json();
    // O plano exato depende dos testes anteriores (que trocam o plano da demonstração); o que importa é ver o próprio.
    expect(["pro", "gratis"]).toContain(s.plano.slug);
    expect(s.assinatura.status).toBe("ACTIVE");
  });
});
