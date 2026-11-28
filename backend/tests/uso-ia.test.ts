// Uso de IA: créditos (custo por modelo e cache), janelas de São Paulo, limites do plano em perguntas (mês, semana,
// dia), pacote avulso, o que NÃO conta, registro de uso nos caminhos de chat e documento, exportação e exclusão.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { AuthService } from "../src/services/auth.service.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { calcCreditos, custoUsd } from "../src/services/creditos.js";
import { dateSP, monthSP, startOfDaySP, weekSP } from "../src/services/clock.js";
import { UsoIaService } from "../src/services/uso-ia.service.js";
import type { AnthropicMessageLike, ModelClient } from "../src/agent/model.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { scenarioDriver, offlineHttp } from "./fixtures/agent.js";
import { SCENARIOS } from "./fixtures/scenarios.js";

const SOL = "2026-11-28T15:00:00Z"; // sábado 12h em São Paulo
let agora = new Date(SOL);
let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
let ip = 0;
let modoModelo: "ok" | "falha" = "ok";
const savedKey = process.env.ANTHROPIC_API_KEY;
const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];

const USO = { input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 5000, cache_creation_input_tokens: 0 };
const resposta = (): AnthropicMessageLike => ({
  content: [{ type: "tool_use", id: "t1", name: "responder", input: { escopo: "MEI_RIO", paragrafos: [{ texto: "Posso ajudar com o seu MEI.", evidencias: [] }], perguntas_ao_usuario: [], acoes_propostas: [] } }],
  stop_reason: "tool_use", usage: USO,
});
const comUso = (m: ModelClient, usage: AnthropicMessageLike["usage"]): ModelClient => ({
  async createMessage(p) { return { ...(await m.createMessage(p)), usage }; },
});

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  c = createContainer(handle.db, {
    clock: () => agora, http: offlineHttp,
    chatModel: () => (modoModelo === "falha" ? { createMessage: async () => { throw new Error("overloaded"); } } : new ReplayModelClient(Array.from({ length: 6 }, resposta))),
    titleModel: () => new ReplayModelClient([{ content: [{ type: "text", text: "Ajuda com o MEI" }], stop_reason: "end_turn", usage: { input_tokens: 300, output_tokens: 10 } }]),
    agentDriver: (input) => { const d = scenarioDriver(input); return d && { ...d, model: comUso(d.model, { input_tokens: 3000, output_tokens: 500 }) }; },
  });
  await seedDefaults(c.repos);
  app = buildApp(c, { adminToken: "t", corsOrigins: [], limits: { perMinute: 100_000, perDay: 100_000 }, loginPerMinute: 100_000 });
  await app.ready();
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

async function conta(email: string, plano?: "pro" | "pro_anual") {
  await new AuthService(c.repos).ensureUser(email, "Pessoa", "senha-forte-1");
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "senha-forte-1" }, remoteAddress: `10.90.0.${++ip % 250}` });
  const cookie = cookieOf(r);
  const userId = r.json().user.id as string;
  await c.repos.profile.upsert(userId, DEMO_PROFILE);
  await c.repos.ledger.insertNotas(userId, buildDemoLedger().notas.map((n) => ({ ...n, id: `${n.id}-${userId}` })));
  await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } });
  if (plano) await c.services.plans.subscribe(userId, plano);
  return { cookie, userId };
}
const api = (cookie: string, method: string, url: string, payload?: object) =>
  app.inject({ method: method as "GET", url, headers: { cookie }, ...(payload ? { payload } : {}), remoteAddress: `10.91.0.${++ip % 250}` });
const pergunta = (cookie: string, mensagem = "oi, tudo bem?") => api(cookie, "POST", "/api/chat", { mensagem });
/** Linhas de reserva de perguntas em datas dadas (como se tivessem sido feitas). */
async function perguntasEm(userId: string, quando: string[], modelo: "pergunta" | "pergunta_extra" = "pergunta") {
  for (const q of quando) await c.repos.usoIa.insert({ id: `ia_${userId}_${q}_${Math.random()}`, userId, ocorreuEm: new Date(q), fonte: "chat", modelo, creditos: 0, refId: null });
}
const uso = async (cookie: string) => (await api(cookie, "GET", "/api/uso")).json();

describe("créditos", () => {
  it("1 crédito = US$ 0,001: soma entrada, escrita e leitura de cache e saída, pelo preço do modelo, arredondando para cima", () => {
    // Haiku 5.5: 2.000 tokens de saída = US$ 0,001 = exatamente 1 crédito
    expect(calcCreditos("claude-haiku-5-5", { entrada: 0, saida: 2000, escritaCache: 0, leituraCache: 0 })).toBe(1);
    expect(calcCreditos("claude-haiku-5-5", { entrada: 0, saida: 2001, escritaCache: 0, leituraCache: 0 })).toBe(2);
    // Sonnet 5.5: 10.000 in (US$ 0,02) + 5.000 escrita (0,0125) + 20.000 leitura (0,002) + 2.000 out (0,02) = US$ 0,0545
    const t = { entrada: 10_000, escritaCache: 5000, leituraCache: 20_000, saida: 2000 };
    expect(custoUsd("claude-sonnet-5-5", t)).toBeCloseTo(0.0545, 6);
    expect(calcCreditos("claude-sonnet-5-5", t)).toBe(55);
    // O cache é mais barato que a entrada, e o mesmo uso custa mais no Sonnet que no Haiku
    expect(calcCreditos("claude-haiku-5-5", { entrada: 0, saida: 0, escritaCache: 0, leituraCache: 100_000 })).toBe(1);
    expect(calcCreditos("claude-haiku-5-5", { entrada: 100_000, saida: 0, escritaCache: 0, leituraCache: 0 })).toBe(10);
    expect(calcCreditos("claude-haiku-5-5", t)).toBeLessThan(calcCreditos("claude-sonnet-5-5", t));
    // Prompt acima de 100K tokens no Haiku usa a tabela longa (US$ 0,50 por 1M de entrada)
    expect(calcCreditos("claude-haiku-5-5", { entrada: 120_000, saida: 0, escritaCache: 0, leituraCache: 0 })).toBe(60);
    // Chamada com algum token custa ao menos 1; sem token, 0; modelo desconhecido é cobrado como o mais caro
    expect(calcCreditos("claude-haiku-5-5", { entrada: 1, saida: 0, escritaCache: 0, leituraCache: 0 })).toBe(1);
    expect(calcCreditos("claude-haiku-5-5", { entrada: 0, saida: 0, escritaCache: 0, leituraCache: 0 })).toBe(0);
    expect(calcCreditos("modelo-novo", t)).toBe(55);
  });
});

describe("janelas em horário de São Paulo", () => {
  it("a semana vai de segunda 00:00 a domingo 23:59: domingo 23:30 ainda é a semana velha, segunda 00:10 já é a nova", () => {
    const domingo = weekSP(new Date("2026-11-30T02:30:00Z")); // domingo 29/11, 23h30 em SP
    expect(domingo.dia).toBe("2026-11-23");
    expect(domingo.renovaDia).toBe("2026-11-30");
    expect(domingo.fim.toISOString()).toBe("2026-11-30T03:00:00.000Z");
    const segunda = weekSP(new Date("2026-11-30T03:10:00Z")); // segunda 30/11, 00h10 em SP
    expect(segunda.dia).toBe("2026-11-30");
    expect(segunda.renovaDia).toBe("2026-12-07");
    expect(segunda.inicio.toISOString()).toBe("2026-11-30T03:00:00.000Z");
  });
  it("o mês é o mês-calendário de SP: 30/11 22h30 (01h30 UTC de 1/12) ainda é novembro", () => {
    const m = monthSP(new Date("2026-12-01T01:30:00Z"));
    expect(m.mes).toBe("2026-11");
    expect(m.renovaDia).toBe("2026-12-01");
    expect(dateSP(new Date("2026-12-01T01:30:00Z"))).toBe("2026-11-30");
    expect(startOfDaySP("2026-12-01").toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(monthSP(new Date("2026-12-15T12:00:00Z")).renovaDia).toBe("2027-01-01");
  });
});

describe("limites em perguntas (HTTP)", () => {
  it("Grátis, janela semanal: 402 com a data de renovação; o domingo 23:30 ainda barra e a segunda 00:10 libera", async () => {
    agora = new Date(SOL);
    const { cookie, userId } = await conta("semana@x.com");
    // 8 perguntas de segunda a sexta (dias diferentes: o teto diário é 10) + 2 hoje = 10 na semana
    await perguntasEm(userId, ["2026-11-23T15:00:00Z", "2026-11-23T16:00:00Z", "2026-11-24T15:00:00Z", "2026-11-24T16:00:00Z", "2026-11-25T15:00:00Z", "2026-11-25T16:00:00Z", "2026-11-26T15:00:00Z", "2026-11-27T15:00:00Z"]);
    expect((await pergunta(cookie)).statusCode).toBe(200);
    expect((await pergunta(cookie)).statusCode).toBe(200);
    const r = await pergunta(cookie);
    expect(r.statusCode).toBe(402);
    expect(r.json()).toMatchObject({ error: "PLAN_LIMIT", recurso: "perguntas_semana", limite: 10, usados: 10, plano: "pro", pacote: true,
      renovaEm: "2026-11-30T03:00:00.000Z", message: expect.stringMatching(/limite semanal de 10 perguntas acabou\. Renova segunda-feira, dia 30\./) });
    agora = new Date("2026-11-30T02:30:00Z"); // domingo 23h30 em SP
    expect((await pergunta(cookie)).statusCode).toBe(402);
    agora = new Date("2026-11-30T03:10:00Z"); // segunda 00h10 em SP
    expect((await pergunta(cookie)).statusCode).toBe(200);
    agora = new Date(SOL);
  });

  it("Grátis, teto diário: a 11ª pergunta do dia → 402 'volte amanhã'", async () => {
    const { cookie, userId } = await conta("dia@x.com");
    await perguntasEm(userId, Array.from({ length: 10 }, (_, i) => `2026-11-28T${String(12 + (i % 5)).padStart(2, "0")}:0${i}:00Z`));
    const r = await pergunta(cookie);
    expect(r.statusCode).toBe(402);
    expect(r.json()).toMatchObject({ recurso: "perguntas_dia", limite: 10, message: expect.stringMatching(/10 perguntas de hoje\. Volte amanhã/) });
  });

  it("Grátis, cota do mês: 30 perguntas → 402 'renova dia 1º de dezembro'; outra conta segue", async () => {
    const { cookie, userId } = await conta("mes@x.com");
    const outra = await conta("mes-outra@x.com");
    await perguntasEm(userId, Array.from({ length: 30 }, (_, i) => `2026-11-${String(2 + (i % 20)).padStart(2, "0")}T15:00:00Z`));
    const r = await pergunta(cookie);
    expect(r.statusCode).toBe(402);
    expect(r.json()).toMatchObject({ recurso: "perguntas_mes", limite: 30, message: expect.stringMatching(/30 perguntas deste mês do seu plano\. Renova dia 1º de dezembro\./) });
    expect((await pergunta(outra.cookie)).statusCode).toBe(200);
    const u = await uso(cookie);
    expect(u.perguntas.mes).toMatchObject({ usadas: 30, limite: 30, percentual: 100 });
  });

  it("pacote avulso: 200 perguntas extras depois da cota do mês e por cima da janela semanal; vale até o fim do mês", async () => {
    const { cookie, userId } = await conta("pacote@x.com");
    await perguntasEm(userId, Array.from({ length: 30 }, (_, i) => `2026-11-${String(2 + (i % 20)).padStart(2, "0")}T15:00:00Z`));
    expect((await pergunta(cookie)).statusCode).toBe(402);
    const compra = await api(cookie, "POST", "/api/pacotes");
    expect(compra.statusCode).toBe(200);
    expect(compra.json().perguntas.extras).toMatchObject({ comprados: 200, usados: 0, disponiveis: 200 });
    expect((await pergunta(cookie)).statusCode).toBe(200);
    const u = await uso(cookie);
    expect(u.perguntas.extras).toMatchObject({ comprados: 200, usados: 1, disponiveis: 199 });
    expect(u.perguntas.mes.usadas).toBe(30); // a extra não entra na cota do mês
    expect(u.pacote).toEqual({ quantidade: 200, precoCents: 990 });
    // Fim do mês: o pacote vence (e a cota do mês renova)
    agora = new Date("2026-12-01T03:30:00Z");
    expect((await uso(cookie)).perguntas.extras).toMatchObject({ comprados: 0, disponiveis: 0 });
    agora = new Date(SOL);
  });

  it("pacote passa por cima da janela semanal mesmo com cota do mês sobrando", async () => {
    const { cookie, userId } = await conta("pacote-semana@x.com");
    await perguntasEm(userId, ["2026-11-23T15:00:00Z", "2026-11-23T16:00:00Z", "2026-11-24T15:00:00Z", "2026-11-24T16:00:00Z", "2026-11-25T15:00:00Z", "2026-11-25T16:00:00Z", "2026-11-26T15:00:00Z", "2026-11-26T16:00:00Z", "2026-11-27T15:00:00Z", "2026-11-27T16:00:00Z"]);
    expect((await pergunta(cookie)).statusCode).toBe(402);
    await api(cookie, "POST", "/api/pacotes");
    expect((await pergunta(cookie)).statusCode).toBe(200);
    expect((await uso(cookie)).perguntas).toMatchObject({ semana: { usadas: 10 }, mes: { usadas: 10 }, extras: { usados: 1 } });
  });

  it("Pro: 400 por mês, 120 por semana, 40 por dia; plano anual tem os mesmos limites e dura 12 meses", async () => {
    const pro = await conta("pro@x.com", "pro");
    expect((await uso(pro.cookie)).perguntas).toMatchObject({ mes: { limite: 400 }, semana: { limite: 120 }, dia: { limite: 40 } });
    await perguntasEm(pro.userId, Array.from({ length: 120 }, (_, i) => `2026-11-${String(23 + (i % 5)).padStart(2, "0")}T${String(10 + (i % 8)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}:00Z`).map((x, i) => (i < 8 ? x.replace(/^2026-11-\d\d/, "2026-11-23") : x)));
    // 120 na semana (e algumas hoje? as datas vão de 23 a 27): a próxima bate na janela semanal
    const r = await pergunta(pro.cookie);
    expect(r.statusCode).toBe(402);
    expect(r.json()).toMatchObject({ recurso: "perguntas_semana", limite: 120, plano: null });
    expect(r.json().message).toMatch(/pacote de perguntas extras/);

    const anual = await conta("anual@x.com", "pro_anual");
    const s = (await api(anual.cookie, "GET", "/api/subscription")).json();
    expect(s.plano).toMatchObject({ slug: "pro_anual", priceCents: 19900, interval: "year", per: "por ano" });
    expect((new Date(s.assinatura.renovaEm).getTime() - agora.getTime()) / 86_400_000).toBeGreaterThan(360);
    expect((await uso(anual.cookie)).perguntas.mes.limite).toBe(400);
  });
});

describe("o que não usa IA nunca gasta cota", () => {
  it("XML de nota (lido por código), DAS, teto e alertas seguem funcionando com a cota toda gasta", async () => {
    const { cookie, userId } = await conta("ilimitado@x.com");
    await perguntasEm(userId, Array.from({ length: 30 }, (_, i) => `2026-11-${String(2 + (i % 20)).padStart(2, "0")}T15:00:00Z`));
    const semTitulo = async () => (await c.repos.usoIa.all(userId)).filter((l) => l.fonte !== "titulo").length; // o título da conversa nova é só gasto de créditos
    const antes = await semTitulo();
    for (const url of ["/api/das", "/api/alertas", "/api/treasury/limit", "/api/ledger", "/api/crm/clients"]) expect((await api(cookie, "GET", url)).statusCode, url).toBe(200);
    const xml = `<?xml version="1.0" encoding="UTF-8"?><NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00"><infNFSe Id="NFS33045572248173629000160000000000014226110000000017"><xLocEmi>Rio de Janeiro</xLocEmi><nNFSe>142</nNFSe><dhProc>2026-10-03T10:12:00-03:00</dhProc><emit><CNPJ>48173629000160</CNPJ><xNome>RAFAEL SOUZA INSTALACOES ELETRICAS</xNome></emit><valores><vLiq>1150.00</vLiq></valores><DPS versao="1.00"><infDPS Id="DPS1"><dhEmi>2026-10-03T10:00:00-03:00</dhEmi><dCompet>2026-10-02</dCompet><prest><CNPJ>48173629000160</CNPJ></prest><toma><CNPJ>37291584000101</CNPJ><xNome>Bar Sabor Ltda</xNome></toma><serv><cServ><cTribNac>070201</cTribNac><xDescServ>Instalação elétrica</xDescServ></cServ></serv><valores><vServPrest><vServ>1150.00</vServ></vServPrest></valores></infDPS></DPS></infNFSe></NFSe>`;
    const r = await api(cookie, "POST", "/api/chat", { mensagem: "segue a nota", anexo: { kind: "xml", texto: xml } });
    expect(r.statusCode).toBe(200);
    expect(r.json().status).toBe("DOCUMENTO");
    expect(await semTitulo()).toBe(antes); // nenhuma reserva, nenhuma chamada ao modelo
    expect((await pergunta(cookie)).statusCode).toBe(402); // e a pergunta ao modelo continua barrada
  });

  it("turno que falha antes de responder devolve a pergunta", async () => {
    const { cookie, userId } = await conta("falha@x.com");
    modoModelo = "falha";
    expect((await pergunta(cookie)).statusCode).toBe(502);
    modoModelo = "ok";
    expect((await uso(cookie)).perguntas.mes.usadas).toBe(0);
    expect((await c.repos.usoIa.all(userId)).filter((l) => l.modelo === "pergunta")).toHaveLength(0);
  });
});

describe("registro do uso (chat e documento)", () => {
  it("o chat registra cada chamada ao modelo com tokens e créditos, e o título entra como fonte própria", async () => {
    const { cookie, userId } = await conta("registro-chat@x.com");
    const r = await pergunta(cookie, "oi, quem é você?");
    expect(r.statusCode).toBe(200);
    const linhas = await c.repos.usoIa.all(userId);
    const chat = linhas.filter((l) => l.fonte === "chat" && l.modelo !== "pergunta");
    expect(chat.length).toBeGreaterThanOrEqual(1);
    expect(chat[0]).toMatchObject({ modelo: "claude-haiku-5-5", tokensIn: 1000, tokensOut: 200, cacheRead: 5000, cacheWrite: 0, refId: expect.stringMatching(/^c_/) });
    expect(chat[0].creditos).toBe(calcCreditos("claude-haiku-5-5", { entrada: 1000, saida: 200, escritaCache: 0, leituraCache: 5000 }));
    expect(chat[0].ocorreuEm.toISOString()).toBe(SOL.replace("Z", ".000Z"));
    const titulo = linhas.filter((l) => l.fonte === "titulo");
    expect(titulo).toHaveLength(1);
    expect(titulo[0]).toMatchObject({ tokensIn: 300, tokensOut: 10, refId: null });
    const u = await uso(cookie);
    expect(u.perguntas.mes.usadas).toBe(1);
    expect(u.mes.turnos).toBe(1);
    expect(u.porFonte.chat).toBeGreaterThan(0);
    expect(u.porFonte.titulo).toBe(1);
  });

  it("o agente de documentos registra o uso (e texto conta como pergunta; arquivo conta como arquivo, não como pergunta)", async () => {
    const { cookie, userId } = await conta("registro-doc@x.com");
    const r = await api(cookie, "POST", "/api/agent", { input: { kind: "text", text: SCENARIOS.CASO_2_DEFESA_ISS.text }, now: "2026-11-28" });
    expect(r.statusCode).toBe(200);
    const linhas = await c.repos.usoIa.all(userId);
    const doc = linhas.filter((l) => l.fonte === "documento" && l.modelo !== "pergunta");
    expect(doc.length).toBeGreaterThanOrEqual(1);
    expect(doc[0]).toMatchObject({ tokensIn: 3000, tokensOut: 500, refId: r.json().runId });
    expect(doc[0].creditos).toBe(calcCreditos(doc[0].modelo, { entrada: 3000, saida: 500, escritaCache: 0, leituraCache: 0 }));
    expect(linhas.filter((l) => l.modelo === "pergunta")).toHaveLength(1);
    expect((await uso(cookie)).perguntas.mes.usadas).toBe(1);
  });
});

describe("resumo do mês e das 8 semanas", () => {
  it("soma créditos, tokens e turnos do mês; por fonte; 8 semanas com a atual por último", async () => {
    agora = new Date(SOL);
    const { cookie, userId } = await conta("resumo@x.com");
    const ins = (id: string, quando: string, fonte: "chat" | "documento" | "titulo", creditos: number, ref: string | null) =>
      c.repos.usoIa.insert({ id, userId, ocorreuEm: new Date(quando), fonte, modelo: "claude-haiku-5-5", tokensIn: 100, tokensOut: 10, cacheWrite: 0, cacheRead: 1000, creditos, refId: ref });
    await ins("r1", "2026-11-03T15:00:00Z", "chat", 10, "c_a");
    await ins("r2", "2026-11-03T15:01:00Z", "chat", 5, "c_a");      // mesmo turno
    await ins("r3", "2026-11-10T15:00:00Z", "documento", 30, "r_b");
    await ins("r4", "2026-11-10T15:00:30Z", "titulo", 1, null);
    await ins("r5", "2026-11-27T15:00:00Z", "chat", 7, "c_c");      // semana atual
    await ins("r6", "2026-10-30T15:00:00Z", "chat", 99, "c_old");  // outubro: fora do mês
    const u = await uso(cookie);
    expect(u.mes).toMatchObject({ mes: "2026-11", creditos: 53, tokens: 5 * 1110, turnos: 3 });
    expect(u.porFonte).toEqual({ chat: 22, documento: 30, titulo: 1 });
    expect(u.creditos).toMatchObject({ mes: 53, semana: 7, tetoDia: 300 });
    expect(u.semanas).toHaveLength(8);
    expect(u.semanas[7]).toMatchObject({ semana: "2026-11-23", creditos: 7 });
    expect(u.semanas[6]).toMatchObject({ semana: "2026-11-16", creditos: 0 });
    expect(u.semanas[5]).toMatchObject({ semana: "2026-11-09", creditos: 31 });
    expect(u.semanas[4]).toMatchObject({ semana: "2026-11-02", creditos: 15 });
    expect(u.semanas[3]).toMatchObject({ semana: "2026-10-26", creditos: 99 });
    expect(u.semanas[0].semana).toBe("2026-10-05");
    expect(u.perguntas.semana).toMatchObject({ limite: 10, renovaDia: "2026-11-30", renovaTexto: "segunda-feira, dia 30" });
  });
});

describe("teto diário de gasto em créditos (trava do operador, no banco)", () => {
  it("passou do teto de créditos do dia → 429; vale para qualquer plano e renova no outro dia", async () => {
    const { userId } = await conta("teto@x.com", "pro");
    const svc = new UsoIaService(c.repos, c.services.plans, () => agora, 5);
    await c.repos.usoIa.insert({ id: "teto1", userId, ocorreuEm: agora, fonte: "chat", modelo: "claude-haiku-5-5", tokensIn: 1, creditos: 5, refId: "c_x" });
    await expect(svc.countQuestion(userId, "chat")).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });
    await expect(svc.assertCap(userId)).rejects.toMatchObject({ status: 429 });
    const amanha = new UsoIaService(c.repos, c.services.plans, () => new Date("2026-11-29T15:00:00Z"), 5);
    expect(await amanha.countQuestion(userId, "chat")).toMatchObject({ tipo: "pergunta" });
  });
});

describe("LGPD: exportação e exclusão", () => {
  it("a exportação traz uso_ia e os pacotes; apagar a conta apaga os dois", async () => {
    const { cookie, userId } = await conta("lgpd-uso@x.com");
    await pergunta(cookie);
    await api(cookie, "POST", "/api/pacotes");
    const exp = (await api(cookie, "GET", "/api/account/export")).json();
    expect(exp.usoIa.length).toBeGreaterThanOrEqual(2);
    expect(exp.usoIa[0]).not.toHaveProperty("userId");
    expect(exp.usoIa.some((l: { fonte: string }) => l.fonte === "chat")).toBe(true);
    expect(exp.pacotesPerguntas).toHaveLength(1);
    expect(exp.pacotesPerguntas[0]).toMatchObject({ quantidade: 200, precoCents: 990 });
    const del = await api(cookie, "DELETE", "/api/account", { password: "senha-forte-1", confirmacao: "APAGAR" });
    expect(del.statusCode).toBe(200);
    expect(await c.repos.usoIa.all(userId)).toHaveLength(0);
    expect(await c.repos.pacotes.all(userId)).toHaveLength(0);
  });
});
