// SPEC Parte II: aviso de privacidade, XML de nota pelo chat, duplicata pelo documento, exclusão de conversa e de conta,
// exportação, retenção e validação de PDF. Tudo pela API, com banco em memória e sem chave da Anthropic.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DEPS, TEST_NOW } from "./fixtures/agent.js";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { AuthService } from "../src/services/auth.service.js";
import { AccountService } from "../src/services/account.service.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { DEMO_PROFILE } from "../src/defaults/demo.js";
import { runs } from "../src/db/schema.js";

let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
let ip = 0;
const savedKey = process.env.ANTHROPIC_API_KEY;

const MEI = DEMO_PROFILE.cnpj;
const nfse = (chave: string, tomador = "37291584000101", emitente = MEI) => `<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe Id="NFS${chave}">
  <nNFSe>77</nNFSe><dhProc>2026-10-03T10:12:00-03:00</dhProc><emit><CNPJ>${emitente}</CNPJ><xNome>EMITENTE</xNome></emit>
  <DPS><infDPS><dhEmi>2026-10-03T10:00:00-03:00</dhEmi><dCompet>2026-10-02</dCompet><prest><CNPJ>${emitente}</CNPJ></prest>
  <toma><CNPJ>${tomador}</CNPJ><xNome>Bar e Restaurante Sabor de Botafogo Ltda</xNome></toma>
  <serv><cServ><cTribNac>070201</cTribNac><xDescServ>Manutenção elétrica</xDescServ></cServ></serv>
  <valores><vServPrest><vServ>980.00</vServ></vServPrest></valores></infDPS></DPS></infNFSe></NFSe>`;
const CHAVE_A = "33045572248173629000160000000000007726100000000011";
const CHAVE_B = "33045572248173629000160000000000007826100000000012";

const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];

/** Conta nova com perfil do MEI; aceita o aviso salvo `semAceite`. */
async function conta(email: string, opts: { semAceite?: boolean } = {}) {
  await new AuthService(c.repos).ensureUser(email, "Pessoa", "senha-forte-1");
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "senha-forte-1" }, remoteAddress: `10.80.0.${++ip}` });
  const cookie = cookieOf(r);
  const userId = r.json().user.id as string;
  await c.repos.profile.upsert(userId, DEMO_PROFILE);
  if (!opts.semAceite) await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } });
  return { cookie, userId };
}
const chat = (cookie: string, payload: object) =>
  app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload, remoteAddress: `10.81.0.${++ip % 250}` });
const xmlMsg = (xml: string, extra: object = {}) => ({ mensagem: "segue o xml da nota", anexo: { kind: "xml", texto: xml }, now: "2026-11-28", ...extra });

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  c = createContainer(handle.db, TEST_DEPS);
  await seedDefaults(c.repos);
  await c.services.settings.update({ demoNow: TEST_NOW });
  app = buildApp(c, { adminToken: "segredo", corsOrigins: [], limits: { perMinute: 1000, perDay: 10_000 }, loginPerMinute: 1000 });
  await app.ready();
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

describe("aviso de privacidade (CA-LGPD-5)", () => {
  it("é público, e sem aceite o chat não manda nada ao modelo", async () => {
    const aviso = await app.inject({ method: "GET", url: "/api/privacy" });
    expect(aviso.statusCode).toBe(200);
    expect(aviso.json().versao).toBe(PRIVACY_VERSION);
    const { cookie } = await conta("sem-aceite@x.com", { semAceite: true });
    const r = await chat(cookie, xmlMsg(nfse(CHAVE_A)));
    expect(r.statusCode).toBe(403);
    expect(r.json().error).toBe("PRIVACY_REQUIRED");
    expect((await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: "2020-01-01" } })).statusCode).toBe(409);
    expect((await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } })).statusCode).toBe(200);
    expect((await chat(cookie, xmlMsg(nfse(CHAVE_A)))).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } })).json().user.privacyVersion).toBe(PRIVACY_VERSION);
  });
});

describe("XML de nota pelo chat (CA-DOC-5) e duplicata pelo documento (CA-DOC-2)", () => {
  it("nota emitida pelo MEI: lida sem modelo, registrada só na confirmação, com a data de competência", async () => {
    const { cookie } = await conta("xml@x.com");
    const r = (await chat(cookie, xmlMsg(nfse(CHAVE_A)))).json();
    expect(r.status).toBe("DOCUMENTO");
    expect(r.metrics.modelCalls).toBe(0);
    expect(r.documento.deliverable).toMatchObject({ kind: "NOTA_IMPORTADA", papel: "RECEITA", numero: "77", valor: 98000, data: "2026-10-02" });
    expect(r.acoesPropostas).toEqual([expect.objectContaining({ tipo: "CONFIRMAR_REGISTRO" })]);
    expect((await app.inject({ method: "GET", url: "/api/ledger?ano=2026", headers: { cookie } })).json().notas.length).toBe(0);

    const ok = await app.inject({ method: "POST", url: `/api/runs/${r.documento.runId}/confirm`, headers: { cookie }, payload: {} });
    expect(ok.statusCode).toBe(200);
    const notas = (await app.inject({ method: "GET", url: "/api/ledger?ano=2026", headers: { cookie } })).json().notas;
    expect(notas).toEqual([expect.objectContaining({ dataEmissao: "2026-10-02", valor: 98000, tomadorDoc: "37291584000101" })]);

    // Mesma nota de novo, noutro dia: a chave de acesso denuncia a duplicata.
    const again = (await chat(cookie, xmlMsg(nfse(CHAVE_A).replace(/\n\s*/g, ""), { now: "2026-11-29" }))).json();
    expect(again.documento.possivelDuplicata).not.toBeNull();
    const dup = await app.inject({ method: "POST", url: `/api/runs/${again.documento.runId}/confirm`, headers: { cookie }, payload: {} });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error).toBe("POSSIBLE_DUPLICATE");
  });

  it("nota de outro CNPJ não vira proposta de registro", async () => {
    const { cookie } = await conta("alheia@x.com");
    const r = (await chat(cookie, xmlMsg(nfse(CHAVE_B, "37291584000101", "11222333000181")))).json();
    expect(r.documento.status).toBe("NEEDS_REVIEW");
    expect(r.acoesPropostas).toEqual([]);
  });

  it("XML inválido ou com ENTITY → 400", async () => {
    const { cookie } = await conta("xml-ruim@x.com");
    expect((await chat(cookie, xmlMsg("<NFSe><infNFSe></infNFSe></NFSe>"))).statusCode).toBe(400);
    expect((await chat(cookie, xmlMsg(`<!DOCTYPE a [<!ENTITY x "y">]>${nfse(CHAVE_B)}`))).statusCode).toBe(400);
  });
});

describe("PDF (CA-DOC-4)", () => {
  const pdf = (body: string) => Buffer.from(`%PDF-1.4\n${body}\n%%EOF`, "latin1").toString("base64");
  it("valida tipo real, páginas e senha antes do modelo", async () => {
    const { cookie } = await conta("pdf@x.com");
    const send = (base64: string) => chat(cookie, { mensagem: "minha nota", anexo: { kind: "pdf", base64 } });
    const grande = await send(pdf("<< /Type /Page >>\n".repeat(11)));
    expect(grande.statusCode).toBe(400);
    expect(grande.json().message).toMatch(/11 páginas/);
    expect((await send(pdf("<< /Encrypt 5 0 R >> << /Type /Page >>"))).json().error).toBe("UNSUPPORTED_FILE");
    expect((await send(Buffer.from("não sou pdf").toString("base64"))).json().error).toBe("UNSUPPORTED_FILE");
    // PDF válido chega ao pipeline; sem chave da Anthropic, o live fica indisponível (não é erro de arquivo).
    const valido = await send(pdf("<< /Type /Pages /Kids [3 0 R] >> << /Type /Page >>"));
    expect(valido.statusCode).toBe(503);
  });
});

describe("apagar conversa (L2), exportar e apagar conta (CA-LGPD-1/2)", () => {
  it("apagar a conversa leva a análise não confirmada; a confirmada fica", async () => {
    const { cookie } = await conta("conversa@x.com");
    const pendente = (await chat(cookie, xmlMsg(nfse(CHAVE_B)))).json();
    const confirmada = (await chat(cookie, xmlMsg(nfse(CHAVE_A), { conversationId: pendente.conversationId }))).json();
    await app.inject({ method: "POST", url: `/api/runs/${confirmada.documento.runId}/confirm`, headers: { cookie }, payload: {} });
    expect((await app.inject({ method: "DELETE", url: `/api/conversations/${pendente.conversationId}`, headers: { cookie } })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: `/api/runs/${pendente.documento.runId}`, headers: { cookie } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/runs/${confirmada.documento.runId}`, headers: { cookie } })).statusCode).toBe(200);
  });

  it("exporta tudo e apaga tudo, com senha e confirmação explícita", async () => {
    const { cookie, userId } = await conta("apagar@x.com");
    const r = (await chat(cookie, xmlMsg(nfse(CHAVE_A)))).json();
    await app.inject({ method: "POST", url: `/api/runs/${r.documento.runId}/confirm`, headers: { cookie }, payload: {} });

    const exp = await app.inject({ method: "GET", url: "/api/account/export", headers: { cookie } });
    expect(exp.statusCode).toBe(200);
    expect(exp.headers["content-disposition"]).toMatch(/attachment/);
    const dados = exp.json();
    expect(dados.conta.email).toBe("apagar@x.com");
    expect(dados.notas).toHaveLength(1);
    expect(dados.analises).toHaveLength(1);
    expect(dados.conversas[0].mensagens).toHaveLength(2);
    expect(JSON.stringify(dados)).not.toContain("password");

    const del = (payload: object) => app.inject({ method: "DELETE", url: "/api/account", headers: { cookie }, payload });
    expect((await del({ password: "errada", confirmacao: "APAGAR" })).statusCode).toBe(403);
    expect((await del({ password: "senha-forte-1" })).statusCode).toBe(400);
    expect((await del({ password: "senha-forte-1", confirmacao: "APAGAR" })).statusCode).toBe(200);

    expect(await c.repos.users.byId(userId)).toBeUndefined();
    expect(await c.repos.profile.get(userId)).toBeUndefined();
    expect(await c.repos.ledger.notas(userId)).toEqual([]);
    expect(await c.repos.runs.all(userId)).toEqual([]);
    expect(await c.repos.conversations.list(userId)).toEqual([]);
    expect((await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } })).statusCode).toBe(401);
  });
});

describe("retenção (CA-LGPD-4)", () => {
  it("apaga análises não confirmadas com mais de 90 dias e mantém as confirmadas", async () => {
    const { cookie, userId } = await conta("retencao@x.com");
    const velha = (await chat(cookie, xmlMsg(nfse(CHAVE_B)))).json().documento.runId as string;
    const confirmada = (await chat(cookie, xmlMsg(nfse(CHAVE_A)))).json().documento.runId as string;
    await app.inject({ method: "POST", url: `/api/runs/${confirmada}/confirm`, headers: { cookie }, payload: {} });
    await handle.db.update(runs).set({ createdAt: new Date("2026-01-01T00:00:00Z") });

    const out = await new AccountService(c.repos, () => new Date("2026-06-01T00:00:00Z")).purge();
    expect(out.analises).toBeGreaterThanOrEqual(1);
    const ids = (await c.repos.runs.all(userId)).map((r) => r.id);
    expect(ids).toContain(confirmada);
    expect(ids).not.toContain(velha);
    expect((await app.inject({ method: "POST", url: "/api/admin/retencao" })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/api/admin/retencao", headers: { "x-admin-token": "segredo" } })).statusCode).toBe(200);
  });
});
