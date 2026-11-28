// Aba Documentos: biblioteca de arquivos da conta (do chat ou enviados direto), com salvar, categoria, busca e posse.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DEPS, TEST_NOW, scenarioDriver } from "./fixtures/agent.js";
import { ReplayModelClient } from "./fixtures/model.js";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { AuthService } from "../src/services/auth.service.js";
import { LIMITE_ARMAZENAMENTO } from "../src/services/anexo.service.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { DEMO_PROFILE } from "../src/defaults/demo.js";
import { MemoryStore } from "../src/storage/index.js";

let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
let store: MemoryStore;
let ip = 0;
let replay: unknown[] = [];
const savedKey = process.env.ANTHROPIC_API_KEY;

const MEI = DEMO_PROFILE.cnpj;
const toolUse = (name: string, input: unknown, id = "tu") => ({ content: [{ type: "tool_use" as const, id, name, input }], stop_reason: "tool_use" });
const nfseLida = (emitenteDoc: string) => ({
  caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "Padaria Pão Carioca", contraparte_doc: "60384715000117",
  descricao_fatos: "Venda de biscoitos artesanais.", bairro_rj: null,
  itens: [{ descricao: "Biscoitos", quantidade: 1, valor_unitario: 23487.9, valor_total_item: 23487.9 }],
  valor_total: 23487.9, data_documento: "2026-11-10", numero_auto_ou_guia: null, tributo_cobrado: null, competencias: null,
  base_calculo: null, aliquota: null, data_ciencia: null, data_vencimento: null, confianca_leitura: 0.93, documento_tipo: "NFSE",
  emitente: { nome: "ALESSANDRA BISCOITOS", documento: emitenteDoc, municipio: "Brasília", uf: "DF" },
  tomador: { nome: "Padaria Pão Carioca Ltda", documento: "60.384.715/0001-17", municipio: "Rio de Janeiro", uf: "RJ" },
  numero_nfse: "3", chave_acesso: null, serie_dps: "1", competencia: "2026-11", data_emissao: "2026-11-10",
  codigo_servico: "17.11.01", codigo_servico_descricao: "Fabricação de biscoitos", cnae_nota: "1091-1/02",
  municipio_incidencia: "Brasília", iss_retido: false, valor_servico: 23487.9, valor_liquido: 23487.9, discriminacao: "Biscoitos.",
});
const nfseXml = (n: number) => `<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe Id="NFS${String(33045572248173629000160000000000007726100000000011n + BigInt(n))}">
  <nNFSe>${n}</nNFSe><dhProc>2026-10-03T10:12:00-03:00</dhProc><emit><CNPJ>${MEI}</CNPJ><xNome>EMITENTE</xNome></emit>
  <DPS><infDPS><dhEmi>2026-10-03T10:00:00-03:00</dhEmi><dCompet>2026-10-02</dCompet><prest><CNPJ>${MEI}</CNPJ></prest>
  <toma><CNPJ>37291584000101</CNPJ><xNome>Bar e Restaurante Sabor de Botafogo Ltda</xNome></toma>
  <serv><cServ><cTribNac>070201</cTribNac><xDescServ>Manutenção elétrica</xDescServ></cServ></serv>
  <valores><vServPrest><vServ>980.00</vServ></vServPrest></valores></infDPS></DPS></infNFSe></NFSe>`;
const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64");
let seq = 100;
const jpg = (n: number) => b64(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]), Buffer.from("JFIF\0" + "x".repeat(40) + n)]));

const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];
async function conta(email: string) {
  await new AuthService(c.repos).ensureUser(email, "Pessoa", "senha-forte-1");
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "senha-forte-1" }, remoteAddress: `10.95.0.${++ip}` });
  const cookie = cookieOf(r);
  const userId = r.json().user.id as string;
  await c.repos.profile.upsert(userId, DEMO_PROFILE);
  await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } });
  return { cookie, userId };
}
const chat = (cookie: string, payload: object) =>
  app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem: "segue o arquivo", now: "2026-11-28", ...payload }, remoteAddress: `10.96.0.${++ip % 250}` });
const api = (cookie: string, method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url, headers: { cookie }, ...(payload ? { payload } : {}), remoteAddress: `10.97.0.${++ip % 250}` });
const listar = async (cookie: string, qs = "") => (await api(cookie, "GET", `/api/documentos${qs}`)).json();
/** Um arquivo já guardado numa conversa (sem passar pelo modelo, que os testes não têm para texto livre). */
async function semear(userId: string, nome = "dados.csv", conversationId?: string) {
  const cid = conversationId ?? "cv_" + (++seq).toString(16).padStart(16, "0");
  if (!conversationId) await c.repos.conversations.insert({ id: cid, userId, title: `Conversa ${seq}` });
  const anexo = await c.services.anexos.save(userId, cid, "m_" + seq, { nome, mime: "text/csv", bytes: Buffer.from(`a;b\n1;${++seq}\n`) });
  return { conversationId: cid, anexo };
}
const csv = (nome = "dados.csv") => ({ kind: "file", nome, base64: b64(`a;b\n1;${++seq}\n`) });

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  store = new MemoryStore();
  c = createContainer(handle.db, {
    ...TEST_DEPS, store,
    agentDriver: (input) => (input.kind === "image" ? { model: new ReplayModelClient(replay as never) } : scenarioDriver(input)),
  });
  await seedDefaults(c.repos);
  await c.services.settings.update({ demoNow: TEST_NOW });
  app = buildApp(c, { adminToken: "segredo", corsOrigins: [], limits: { perMinute: 1000, perDay: 10_000 }, loginPerMinute: 1000 });
  await app.ready();
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

describe("categoria automática (sem IA)", () => {
  it("NOTA_LIDA de nota de terceiros → nota_recebida, com título montado", async () => {
    const a = await conta("doc-auto1@teste.dev");
    replay = [toolUse("classify_and_extract_document", nfseLida("38.492.223/0001-96")), toolUse("audit_rio_fiscal_compliance", { cnae_sugerido: "1091-1/02", descricao_atividade: "Biscoitos", notificacao_tipo: null, argumento_fatos: null }, "tu2")];
    const r = await chat(a.cookie, { anexo: { kind: "image", mediaType: "image/jpeg", base64: jpg(1), nome: "nota.jpg" } });
    expect(r.statusCode).toBe(200);
    expect(r.json().documento.deliverable.kind).toBe("NOTA_LIDA");
    const { documentos } = await listar(a.cookie, "?filtro=todos");
    expect(documentos).toHaveLength(1);
    expect(documentos[0]).toMatchObject({ categoria: "nota_recebida", salvo: false, origem: "chat", nome: "nota.jpg" });
    expect(documentos[0].titulo).toMatch(/^NFS-e 3 · ALESSANDRA BISCOITOS · R\$\s23\.487,90$/);
  });

  it("NOTA_LIDA emitida pelo MEI → nota_emitida; XML importado de receita → nota_emitida", async () => {
    const a = await conta("doc-auto2@teste.dev");
    replay = [toolUse("classify_and_extract_document", nfseLida(MEI))];
    await chat(a.cookie, { anexo: { kind: "image", mediaType: "image/jpeg", base64: jpg(2), nome: "minha.jpg" } });
    await chat(a.cookie, { anexo: { kind: "file", nome: "nota.xml", base64: b64(nfseXml(77)) } });
    const { documentos } = await listar(a.cookie, "?filtro=todos");
    const porNome = Object.fromEntries(documentos.map((d: { nome: string }) => [d.nome, d]));
    expect(porNome["minha.jpg"].categoria).toBe("nota_emitida");
    expect(porNome["nota.xml"].categoria).toBe("nota_emitida");
    expect(porNome["nota.xml"].titulo).toMatch(/^NFS-e 77 · Bar e Restaurante Sabor de Botafogo Ltda · R\$\s980,00$/);
  });

  it("arquivo sem resultado reconhecido: categoria e título nulos (a tela usa o nome)", async () => {
    const a = await conta("doc-auto3@teste.dev");
    await semear(a.userId);
    const [d] = (await listar(a.cookie, "?filtro=todos")).documentos;
    expect(d.categoria).toBeNull();
    expect(d.titulo).toBeNull();
  });
});

describe("listar, filtrar e buscar", () => {
  it("salvos x todos, categoria, busca por título e nome, paginação, título da conversa", async () => {
    const a = await conta("doc-lista@teste.dev");
    const r1 = await semear(a.userId, "vendas-janeiro.csv");
    await semear(a.userId, "outro.csv");
    expect((await listar(a.cookie)).documentos).toHaveLength(0); // padrão: salvos
    const todos = await listar(a.cookie, "?filtro=todos");
    expect(todos.total).toBe(2);
    expect(todos.documentos.every((d: { conversationTitle: string | null }) => !!d.conversationTitle)).toBe(true);
    expect(todos.documentos[0]).toEqual(expect.objectContaining({ id: expect.any(String), mime: "text/csv", tamanho: expect.any(Number), conversationId: expect.any(String), created_at: expect.any(String) }));

    const p = await api(a.cookie, "PATCH", `/api/documentos/${r1.anexo.id}`, { salvo: true, titulo: "Vendas de janeiro", categoria: "recibo" });
    expect(p.statusCode).toBe(200);
    expect(p.json().documento).toMatchObject({ salvo: true, titulo: "Vendas de janeiro", categoria: "recibo" });
    expect((await listar(a.cookie)).documentos.map((d: { id: string }) => d.id)).toEqual([r1.anexo.id]);
    expect((await listar(a.cookie, "?filtro=todos&categoria=recibo")).documentos).toHaveLength(1);
    expect((await listar(a.cookie, "?filtro=todos&categoria=sem")).documentos).toHaveLength(1);
    expect((await listar(a.cookie, "?filtro=todos&categoria=contrato")).documentos).toHaveLength(0);
    expect((await listar(a.cookie, "?filtro=todos&q=JANEIRO")).documentos).toHaveLength(1); // título
    expect((await listar(a.cookie, "?filtro=todos&q=outro.csv")).documentos).toHaveLength(1); // nome
    expect((await listar(a.cookie, "?filtro=todos&q=100%25")).documentos).toHaveLength(0); // % não é curinga
    const pag = await listar(a.cookie, "?filtro=todos&limit=1&offset=1");
    expect(pag).toMatchObject({ total: 2, limit: 1, offset: 1 });
    expect(pag.documentos).toHaveLength(1);
    expect((await api(a.cookie, "GET", "/api/documentos?categoria=xis")).statusCode).toBe(400);
  });
});

describe("salvar, editar, apagar e posse", () => {
  it("PATCH valida e aplica; DELETE apaga arquivo e linha; outra conta recebe 404", async () => {
    const a = await conta("doc-donoa@teste.dev");
    const b = await conta("doc-donob@teste.dev");
    const r = await semear(a.userId);
    const url = `/api/documentos/${r.anexo.id}`;
    expect((await api(b.cookie, "PATCH", url, { salvo: true })).statusCode).toBe(404);
    expect((await api(b.cookie, "DELETE", url)).statusCode).toBe(404);
    expect((await listar(b.cookie, "?filtro=todos")).documentos).toHaveLength(0);
    expect((await app.inject({ method: "GET", url: "/api/documentos" })).statusCode).toBe(401);

    expect((await api(a.cookie, "PATCH", url, { categoria: "nao-existe" })).statusCode).toBe(400);
    expect((await api(a.cookie, "PATCH", url, { campoNovo: 1 })).statusCode).toBe(400);
    const ok = await api(a.cookie, "PATCH", url, { salvo: true, observacao: "guardar para o contador" });
    expect(ok.json().documento).toMatchObject({ salvo: true, observacao: "guardar para o contador" });
    expect((await api(a.cookie, "PATCH", url, { salvo: false, titulo: "" })).json().documento).toMatchObject({ salvo: false, titulo: null });
    expect((await app.inject({ method: "GET", url: `/api/anexos/${r.anexo.id}`, headers: { cookie: a.cookie } })).statusCode).toBe(200);

    const key = `u/${a.userId}/c/${r.conversationId}/${r.anexo.id}`;
    expect(store.files.has(key)).toBe(true);
    expect((await api(a.cookie, "DELETE", url)).statusCode).toBe(200);
    expect(store.files.has(key)).toBe(false);
    expect((await app.inject({ method: "GET", url: `/api/anexos/${r.anexo.id}`, headers: { cookie: a.cookie } })).statusCode).toBe(404);
    expect((await api(a.cookie, "DELETE", url)).statusCode).toBe(404);
  });
});

describe("apagar a conversa", () => {
  it("os salvos ficam (sem conversa); os não salvos saem com seus arquivos", async () => {
    const a = await conta("doc-conv@teste.dev");
    const salvo = await semear(a.userId, "fica.csv");
    const solto = await semear(a.userId, "sai.csv", salvo.conversationId);
    await api(a.cookie, "PATCH", `/api/documentos/${salvo.anexo.id}`, { salvo: true });
    const chaveSalvo = `u/${a.userId}/c/${salvo.conversationId}/${salvo.anexo.id}`;
    expect((await api(a.cookie, "DELETE", `/api/conversations/${salvo.conversationId}`)).statusCode).toBe(200);

    const [d] = (await listar(a.cookie)).documentos;
    expect(d).toMatchObject({ id: salvo.anexo.id, conversationId: null, conversationTitle: null, nome: "fica.csv" });
    expect((await app.inject({ method: "GET", url: `/api/anexos/${salvo.anexo.id}`, headers: { cookie: a.cookie } })).statusCode).toBe(200);
    expect(store.files.has(chaveSalvo)).toBe(true);
    expect((await listar(a.cookie, "?filtro=todos")).documentos).toHaveLength(1);
    expect((await app.inject({ method: "GET", url: `/api/anexos/${solto.anexo.id}`, headers: { cookie: a.cookie } })).statusCode).toBe(404);
    expect(store.files.has(`u/${a.userId}/c/${salvo.conversationId}/${solto.anexo.id}`)).toBe(false);
  });

  it("apagar todas as conversas também preserva os salvos; apagar a conta leva tudo", async () => {
    const a = await conta("doc-todas@teste.dev");
    const um = await semear(a.userId);
    await semear(a.userId);
    await api(a.cookie, "PATCH", `/api/documentos/${um.anexo.id}`, { salvo: true });
    await api(a.cookie, "POST", "/api/documentos", { anexo: csv("direto.csv") });
    await app.inject({ method: "DELETE", url: "/api/conversations", headers: { cookie: a.cookie } });
    expect((await listar(a.cookie, "?filtro=todos")).documentos.map((d: { nome: string }) => d.nome).sort()).toEqual(["dados.csv", "direto.csv"]);
    const del = await app.inject({ method: "DELETE", url: "/api/account", headers: { cookie: a.cookie }, payload: { password: "senha-forte-1", confirmacao: "APAGAR" } });
    expect(del.statusCode).toBe(200);
    expect([...store.files.keys()].filter((k) => k.startsWith(`u/${a.userId}/`))).toHaveLength(0);
    expect(await c.repos.anexos.list(a.userId)).toHaveLength(0);
  });
});

describe("envio direto e limite", () => {
  it("nasce salvo, origem upload, sem conversa; aceita categoria; não deixa tirar dos salvos", async () => {
    const a = await conta("doc-up@teste.dev");
    const r = await api(a.cookie, "POST", "/api/documentos", { anexo: { kind: "pdf", base64: b64("%PDF-1.4 x"), nome: "contrato.pdf" }, titulo: "Contrato do cliente", categoria: "contrato" });
    expect(r.statusCode).toBe(201);
    const d = r.json().documento;
    expect(d).toMatchObject({ salvo: true, origem: "upload", conversationId: null, conversationTitle: null, categoria: "contrato", titulo: "Contrato do cliente", mime: "application/pdf" });
    expect(store.files.has(`u/${a.userId}/d/${d.id}`)).toBe(true);
    expect((await listar(a.cookie)).documentos).toHaveLength(1);
    expect((await api(a.cookie, "PATCH", `/api/documentos/${d.id}`, { salvo: false })).statusCode).toBe(400);
    expect((await app.inject({ method: "GET", url: `/api/anexos/${d.id}`, headers: { cookie: a.cookie } })).headers["content-type"]).toBe("application/pdf");
  });

  it("recusa formato, texto colado, vazio e mais de 3 MB; 413 STORAGE_FULL na cota de 200 MB", async () => {
    const a = await conta("doc-cota@teste.dev");
    const antes = store.files.size;
    expect((await api(a.cookie, "POST", "/api/documentos", { anexo: { kind: "file", nome: "programa.exe", base64: b64("MZ") } })).statusCode).toBe(400);
    expect((await api(a.cookie, "POST", "/api/documentos", { anexo: { kind: "text", texto: "oi" } })).statusCode).toBe(400);
    expect((await api(a.cookie, "POST", "/api/documentos", { anexo: { kind: "xml", texto: "<a/>" } })).statusCode).toBe(400);
    expect((await api(a.cookie, "POST", "/api/documentos", {})).statusCode).toBe(400);
    expect((await api(a.cookie, "POST", "/api/documentos", { anexo: { kind: "file", nome: "grande.csv", base64: b64(Buffer.alloc(3_000_001, 97)) } })).statusCode).toBe(400);
    expect(store.files.size).toBe(antes);
    await c.repos.anexos.insert({
      id: "an_cheio_doc", userId: a.userId, conversationId: null, nome: "grande.csv", mime: "text/csv", tamanho: LIMITE_ARMAZENAMENTO - 5,
      sha256: "0".repeat(64), storageKey: "u/x/d/an_cheio_doc", salvo: true, origem: "upload",
    });
    const r = await api(a.cookie, "POST", "/api/documentos", { anexo: csv() });
    expect(r.statusCode).toBe(413);
    expect(r.json()).toMatchObject({ error: "STORAGE_FULL" });
    expect(store.files.size).toBe(antes);
  });
});

describe("exportação", () => {
  it("traz salvo, título, categoria, observação e origem", async () => {
    const a = await conta("doc-exp@teste.dev");
    const r = await semear(a.userId);
    await api(a.cookie, "PATCH", `/api/documentos/${r.anexo.id}`, { salvo: true, titulo: "Planilha", categoria: "outro", observacao: "obs" });
    await api(a.cookie, "POST", "/api/documentos", { anexo: csv("up.csv") });
    const exp = (await api(a.cookie, "GET", "/api/account/export")).json();
    const doc = exp.anexos.find((x: { id: string }) => x.id === r.anexo.id);
    expect(doc).toMatchObject({ salvo: true, titulo: "Planilha", categoria: "outro", observacao: "obs", origem: "chat", conversaId: r.conversationId });
    expect(exp.anexos.find((x: { nome: string }) => x.nome === "up.csv")).toMatchObject({ salvo: true, origem: "upload", conversaId: null });
  });
});

describe("histórico da conversa", () => {
  it("o anexo da mensagem informa se já foi salvo", async () => {
    const a = await conta("doc-hist@teste.dev");
    replay = [toolUse("classify_and_extract_document", nfseLida(MEI))];
    const r = (await chat(a.cookie, { anexo: { kind: "image", mediaType: "image/jpeg", base64: jpg(9), nome: "h.jpg" } })).json();
    const ler = async () => (await api(a.cookie, "GET", `/api/conversations/${r.conversationId}`)).json().messages.find((m: { role: string }) => m.role === "user").anexo;
    expect((await ler()).salvo).toBe(false);
    await api(a.cookie, "PATCH", `/api/documentos/${r.anexo.id}`, { salvo: true });
    expect((await ler()).salvo).toBe(true);
  });
});
