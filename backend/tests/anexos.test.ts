// Arquivos do chat guardados por conversa: envio, leitura só pela dona, exclusão com a conversa e com a conta,
// exportação, cota de 200 MB e metadados no histórico. Armazenamento em memória, banco em memória, sem rede.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DEPS, TEST_NOW } from "./fixtures/agent.js";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { AuthService } from "../src/services/auth.service.js";
import { LIMITE_ARMAZENAMENTO } from "../src/services/anexo.service.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { DEMO_PROFILE } from "../src/defaults/demo.js";
import { LocalStore, MemoryStore } from "../src/storage/index.js";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
let store: MemoryStore;
let ip = 0;
const savedKey = process.env.ANTHROPIC_API_KEY;

const MEI = DEMO_PROFILE.cnpj;
const nfse = (chave: string) => `<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe Id="NFS${chave}">
  <nNFSe>77</nNFSe><dhProc>2026-10-03T10:12:00-03:00</dhProc><emit><CNPJ>${MEI}</CNPJ><xNome>EMITENTE</xNome></emit>
  <DPS><infDPS><dhEmi>2026-10-03T10:00:00-03:00</dhEmi><dCompet>2026-10-02</dCompet><prest><CNPJ>${MEI}</CNPJ></prest>
  <toma><CNPJ>37291584000101</CNPJ><xNome>Bar e Restaurante Sabor de Botafogo Ltda</xNome></toma>
  <serv><cServ><cTribNac>070201</cTribNac><xDescServ>Manutenção elétrica</xDescServ></cServ></serv>
  <valores><vServPrest><vServ>980.00</vServ></vServPrest></valores></infDPS></DPS></infNFSe></NFSe>`;
let n = 0;
const chave = () => String(33045572248173629000160000000000007726100000000011n + BigInt(++n));
const xmlFile = () => ({ kind: "file", nome: "nota.xml", base64: Buffer.from(nfse(chave())).toString("base64") });

const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];
async function conta(email: string) {
  await new AuthService(c.repos).ensureUser(email, "Pessoa", "senha-forte-1");
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "senha-forte-1" }, remoteAddress: `10.90.0.${++ip}` });
  const cookie = cookieOf(r);
  const userId = r.json().user.id as string;
  await c.repos.profile.upsert(userId, DEMO_PROFILE);
  await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } });
  return { cookie, userId };
}
const chat = (cookie: string, payload: object) =>
  app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem: "segue a nota", now: "2026-11-28", ...payload }, remoteAddress: `10.91.0.${++ip % 250}` });
const getAnexo = (cookie: string, id: string) => app.inject({ method: "GET", url: `/api/anexos/${id}`, headers: { cookie } });

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  store = new MemoryStore();
  c = createContainer(handle.db, { ...TEST_DEPS, store });
  await seedDefaults(c.repos);
  await c.services.settings.update({ demoNow: TEST_NOW });
  app = buildApp(c, { adminToken: "segredo", corsOrigins: [], limits: { perMinute: 1000, perDay: 10_000 }, loginPerMinute: 1000 });
  await app.ready();
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

describe("anexos do chat", () => {
  it("guarda o arquivo, devolve os metadados e só a dona abre", async () => {
    const a = await conta("anexo-dona@teste.dev");
    const outra = await conta("anexo-outra@teste.dev");
    const anexo = xmlFile();
    const r = await chat(a.cookie, { anexo });
    expect(r.statusCode).toBe(200);
    const body = r.json();
    expect(body.anexo).toMatchObject({ nome: "nota.xml", mime: "application/xml" });
    expect(body.anexo.tamanho).toBe(Buffer.from(anexo.base64, "base64").length);
    expect(store.files.get(`u/${a.userId}/c/${body.conversationId}/${body.anexo.id}`)).toBeTruthy();

    const dono = await getAnexo(a.cookie, body.anexo.id);
    expect(dono.statusCode).toBe(200);
    expect(dono.headers["content-type"]).toContain("application/xml");
    expect(dono.headers["cache-control"]).toContain("private");
    expect(String(dono.headers["content-disposition"])).toMatch(/^attachment/); // XML não abre inline
    expect(dono.rawPayload.equals(Buffer.from(anexo.base64, "base64"))).toBe(true);

    expect((await getAnexo(outra.cookie, body.anexo.id)).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/anexos/${body.anexo.id}` })).statusCode).toBe(401);
    expect((await getAnexo(a.cookie, "an_inexistente")).statusCode).toBe(404);
  });

  it("PDF e foto abrem inline; texto colado e arquivo recusado não guardam nada", async () => {
    const a = await conta("anexo-inline@teste.dev");
    await c.repos.conversations.insert({ id: "cv_aaaaaaaaaaaaaaaa", userId: a.userId, title: "t" });
    const pdf = await c.services.anexos.save(a.userId, "cv_aaaaaaaaaaaaaaaa", "m_1", { nome: "áções \"x\".pdf", mime: "application/pdf", bytes: Buffer.from("%PDF-1.4") });
    const foto = await c.services.anexos.save(a.userId, "cv_aaaaaaaaaaaaaaaa", "m_1", { nome: "foto.jpg", mime: "image/jpeg", bytes: Buffer.from([0xff, 0xd8, 0xff]) });
    const rp = await getAnexo(a.cookie, pdf.id);
    expect(rp.headers["content-type"]).toBe("application/pdf");
    expect(String(rp.headers["content-disposition"])).toMatch(/^inline; filename="[^"]*"; filename\*=UTF-8''/);
    expect(rp.headers["x-content-type-options"]).toBe("nosniff");
    expect(String((await getAnexo(a.cookie, foto.id)).headers["content-disposition"])).toMatch(/^inline/);
    const antes = store.files.size;
    // Texto colado (XML) não é arquivo. Arquivo com formato não aceito é recusado antes de guardar.
    const t = await chat(a.cookie, { anexo: { kind: "xml", texto: nfse(chave()) } });
    expect(t.statusCode).toBe(200);
    expect(t.json().anexo).toBeUndefined();
    const ruim = await chat(a.cookie, { anexo: { kind: "file", nome: "programa.exe", base64: Buffer.from("MZ").toString("base64") } });
    expect(ruim.statusCode).toBe(400);
    expect(store.files.size).toBe(antes);
  });

  it("o histórico traz os metadados do anexo, na mensagem do usuário", async () => {
    const a = await conta("anexo-historico@teste.dev");
    const r = (await chat(a.cookie, { anexo: xmlFile() })).json();
    const conv = (await app.inject({ method: "GET", url: `/api/conversations/${r.conversationId}`, headers: { cookie: a.cookie } })).json();
    const user = conv.messages.find((m: { role: string }) => m.role === "user");
    expect(user.hasAttachment).toBe(true);
    expect(user.anexo).toEqual({ ...r.anexo, salvo: false });
    expect(conv.messages.find((m: { role: string }) => m.role === "assistant").anexo).toBeNull();
  });

  it("apagar a conversa apaga os arquivos e as linhas; as outras conversas ficam", async () => {
    const a = await conta("anexo-apagar@teste.dev");
    const um = (await chat(a.cookie, { anexo: xmlFile() })).json();
    const dois = (await chat(a.cookie, { anexo: xmlFile() })).json();
    expect((await app.inject({ method: "DELETE", url: `/api/conversations/${um.conversationId}`, headers: { cookie: a.cookie } })).statusCode).toBe(200);
    expect((await getAnexo(a.cookie, um.anexo.id)).statusCode).toBe(404);
    expect([...store.files.keys()].some((k) => k.includes(um.conversationId))).toBe(false);
    expect((await getAnexo(a.cookie, dois.anexo.id)).statusCode).toBe(200);
    await app.inject({ method: "DELETE", url: "/api/conversations", headers: { cookie: a.cookie } });
    expect((await getAnexo(a.cookie, dois.anexo.id)).statusCode).toBe(404);
    expect([...store.files.keys()].filter((k) => k.startsWith(`u/${a.userId}/`))).toHaveLength(0);
    expect(await c.repos.anexos.list(a.userId)).toHaveLength(0);
  });

  it("exportação lista os anexos; apagar a conta apaga os arquivos", async () => {
    const a = await conta("anexo-conta@teste.dev");
    const r = (await chat(a.cookie, { anexo: xmlFile() })).json();
    const exp = (await app.inject({ method: "GET", url: "/api/account/export", headers: { cookie: a.cookie } })).json();
    expect(exp.anexos).toHaveLength(1);
    expect(exp.anexos[0]).toMatchObject({ id: r.anexo.id, conversaId: r.conversationId, nome: "nota.xml", tamanho: r.anexo.tamanho });
    expect(exp.anexos[0].sha256).toMatch(/^[0-9a-f]{64}$/);
    const del = await app.inject({ method: "DELETE", url: "/api/account", headers: { cookie: a.cookie }, payload: { password: "senha-forte-1", confirmacao: "APAGAR" } });
    expect(del.statusCode).toBe(200);
    expect([...store.files.keys()].filter((k) => k.startsWith(`u/${a.userId}/`))).toHaveLength(0);
    expect(await c.repos.anexos.list(a.userId)).toHaveLength(0);
  });

  it("limite de 200 MB por conta: 413 com mensagem clara, e nada é gasto nem guardado", async () => {
    const a = await conta("anexo-cota@teste.dev");
    const primeira = (await chat(a.cookie, { anexo: xmlFile() })).json();
    // Quase cheio: sobra menos que o tamanho do próximo arquivo.
    await c.repos.anexos.insert({
      id: "an_cheio", userId: a.userId, conversationId: primeira.conversationId, nome: "grande.csv", mime: "text/csv",
      tamanho: LIMITE_ARMAZENAMENTO - primeira.anexo.tamanho - 10, sha256: "0".repeat(64), storageKey: "u/x/c/y/an_cheio",
    });
    const antes = store.files.size;
    const r = await chat(a.cookie, { conversationId: primeira.conversationId, anexo: xmlFile() });
    expect(r.statusCode).toBe(413);
    expect(r.json()).toMatchObject({ error: "STORAGE_FULL" });
    expect(r.json().message).toContain("200 MB");
    expect(store.files.size).toBe(antes);
    // Sem arquivo, a conversa segue normalmente.
    expect((await chat(a.cookie, { conversationId: primeira.conversationId, anexo: { kind: "xml", texto: nfse(chave()) } })).statusCode).toBe(200);
  });
});

describe("drivers de armazenamento", () => {
  it("LocalStore: grava, lê, apaga por prefixo e recusa chave fora do diretório", async () => {
    const dir = await mkdtemp(join(tmpdir(), "emprio-up-"));
    try {
      const s = new LocalStore(dir);
      await s.put("u/1/c/2/a", Buffer.from("oi"), "text/plain");
      await s.put("u/1/c/3/b", Buffer.from("tchau"), "text/plain");
      expect((await s.get("u/1/c/2/a"))?.bytes.toString()).toBe("oi");
      expect((await s.get("u/1/c/2/a"))?.contentType).toBe("text/plain");
      expect(await s.get("u/1/c/2/zzz")).toBeNull();
      await expect(s.put("../fora", Buffer.from("x"), "text/plain")).rejects.toThrow();
      await s.delPrefix("u/1/c/2/");
      expect(await s.get("u/1/c/2/a")).toBeNull();
      expect(await s.get("u/1/c/3/b")).not.toBeNull();
      await s.del("u/1/c/3/b");
      expect(await s.get("u/1/c/3/b")).toBeNull();
      await s.delPrefix("u/1/");
      expect(await readdir(dir)).toEqual(["u"]);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
});
