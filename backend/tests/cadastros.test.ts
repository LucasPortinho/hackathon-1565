// Cadastro de clientes e lançamento manual de notas e despesas: pela API (PGlite) e pelo chat (só propõe, nunca grava).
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
import { buildCarteira, parseDocumento } from "../src/engines/crm.js";
import { prepararCliente, prepararRegistro } from "../src/chat/tools/cadastros.js";
import { prepararAcao } from "../src/chat/tools/conta.js";
import { CHAT_TOOLS } from "../src/chat/tools/index.js";
import { runChatTurn } from "../src/chat/loop.js";
import { detectIntents } from "../src/chat/router.js";
import type { AnthropicMessageLike } from "../src/agent/model.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { createHttpClient } from "../src/integrations/http.js";
import type { ChatToolContext } from "../src/chat/types.js";

const NOW = "2026-11-28";
const CPF = "52998224725";          // válido
const CNPJ_ACADEMIA = "53729061000150";

let handle: DbHandle;
let c: Container;
let app: FastifyInstance;
let demo = "";
let ip = 0;
const savedKey = process.env.ANTHROPIC_API_KEY;
const cookieOf = (r: { headers: Record<string, unknown> }) => String(r.headers["set-cookie"]).split(";")[0];

async function entrar(email: string, password: string) {
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password }, remoteAddress: `10.70.0.${++ip}` });
  const cookie = cookieOf(r);
  await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } });
  return { cookie, userId: r.json().user.id as string };
}
const api = (cookie: string, method: string, url: string, payload?: object) =>
  app.inject({ method: method as "GET", url, headers: { cookie }, ...(payload ? { payload } : {}), remoteAddress: `10.71.0.${++ip % 250}` });
type Cli = { id: string | null; key: string; nome: string; doc: string | null; cadastrado: boolean; qtdNotas: number; emAberto: number; telefone: string | null };
const clientes = async (cookie = demo) => (await api(cookie, "GET", "/api/crm/clients")).json() as Cli[];

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  handle = await createDb("pglite:memory");
  await handle.migrate();
  c = createContainer(handle.db, TEST_DEPS);
  await seedDefaults(c.repos);
  await c.services.settings.update({ demoNow: TEST_NOW });
  await c.services.settings.update({ demoNow: NOW });
  app = buildApp(c, { adminToken: "t", limits: { perMinute: 10_000, perDay: 100_000 } });
  await app.ready();
  demo = (await entrar(DEMO_USER.email, DEMO_USER.password)).cookie;
  await api(demo, "POST", "/api/subscription", { plan: "pro" }); // a cobrança testada abaixo é do Pro
}, 60_000);
afterAll(async () => { await app?.close(); await handle?.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

describe("documento do cliente", () => {
  it("aceita CPF e CNPJ com ou sem pontuação e recusa dígito errado", () => {
    expect(parseDocumento("529.982.247-25")).toEqual({ ok: true, documento: CPF, tipo: "PF" });
    expect(parseDocumento("53.729.061/0001-50")).toEqual({ ok: true, documento: CNPJ_ACADEMIA, tipo: "PJ" });
    expect(parseDocumento("")).toEqual({ ok: true, documento: null, tipo: "DESCONHECIDO" });
    expect(parseDocumento("529.982.247-24")).toMatchObject({ ok: false, erro: expect.stringMatching(/CPF inválido/) });
    expect(parseDocumento("123")).toMatchObject({ ok: false });
  });
});

describe("clientes pela API", () => {
  it("sem sessão: 401", async () => {
    expect((await app.inject({ method: "POST", url: "/api/crm/clients", payload: { nome: "X Y" } })).statusCode).toBe(401);
  });

  it("cria, lista com os números das notas, edita e exclui", async () => {
    // Cliente novo, sem notas: aparece com zero.
    const r = await api(demo, "POST", "/api/crm/clients", { nome: "Oficina do Zé", documento: "529.982.247-25", telefone: "(21) 99999-0000", email: "ZE@oficina.com" });
    expect(r.statusCode).toBe(201);
    const ze = r.json();
    expect(ze).toMatchObject({ nome: "Oficina do Zé", doc: CPF, tipo: "PF", cadastrado: true, qtdNotas: 0, ltv: 0, ultimaNota: null, email: "ze@oficina.com", status: "EM_DIA" });
    expect(ze.id).toMatch(/^cl_/);

    // Cadastro de um cliente que já tem notas: liga pelo documento e herda os números.
    const acad = (await api(demo, "POST", "/api/crm/clients", { nome: "Academia Movimento", documento: CNPJ_ACADEMIA })).json();
    expect(acad).toMatchObject({ cadastrado: true, qtdNotas: 1, emAberto: 430_000, nome: "Academia Movimento" });
    const lista = await clientes();
    expect(lista.filter((x) => x.doc === CNPJ_ACADEMIA)).toHaveLength(1); // não duplica o cliente das notas
    expect(lista.find((x) => x.nome.startsWith("Condomínio"))).toMatchObject({ cadastrado: false, id: null });

    // Duplicado e inválido.
    expect((await api(demo, "POST", "/api/crm/clients", { nome: "Outro nome", documento: CPF })).statusCode).toBe(409);
    expect((await api(demo, "POST", "/api/crm/clients", { nome: "Sem doc", documento: "111.111.111-11" })).statusCode).toBe(400);
    expect((await api(demo, "POST", "/api/crm/clients", { nome: "Z" })).statusCode).toBe(400);
    expect((await api(demo, "POST", "/api/crm/clients", { nome: "Campo extra", userId: "x" })).statusCode).toBe(400);

    // Editar o nome leva as notas junto (continuam ligadas ao cliente).
    const ed = await api(demo, "PATCH", `/api/crm/clients/${acad.id}`, { nome: "Academia Movimento Flamengo", telefone: "" });
    expect(ed.json()).toMatchObject({ nome: "Academia Movimento Flamengo", qtdNotas: 1, telefone: null });
    expect((await api(demo, "GET", "/api/ledger?ano=2026")).json().notas.find((n: { id: string }) => n.id === "s11").tomadorNome).toBe("Academia Movimento Flamengo");
    expect((await api(demo, "PATCH", `/api/crm/clients/${acad.id}`, {})).statusCode).toBe(400);
    expect((await api(demo, "PATCH", `/api/crm/clients/${acad.id}`, { documento: CPF })).statusCode).toBe(409);

    // A cobrança continua achando a nota em aberto pela chave do cliente.
    const cob = await api(demo, "GET", `/api/crm/clients/${encodeURIComponent(ed.json().key)}/cobranca`);
    expect(cob.statusCode).toBe(200);
    expect(cob.json().nota.id).toBe("s11");

    // Excluir só o cadastro: a nota fica, e o cliente volta como "só das notas".
    const del = await api(demo, "DELETE", `/api/crm/clients/${acad.id}`);
    expect(del.json()).toEqual({ ok: true, notasMantidas: 1 });
    expect((await clientes()).find((x) => x.doc === CNPJ_ACADEMIA)).toMatchObject({ cadastrado: false, qtdNotas: 1 });
    expect((await api(demo, "DELETE", `/api/crm/clients/${acad.id}`)).statusCode).toBe(404);
  });

  it("cadastro sem documento se liga às notas pelo nome", async () => {
    await api(demo, "POST", "/api/ledger/notas", { dataEmissao: "2026-11-20", tomadorNome: "Dona Célia", descricao: "Tomada nova", valor: 15_000 });
    const celia = (await api(demo, "POST", "/api/crm/clients", { nome: "dona celia" })).json();
    expect(celia).toMatchObject({ cadastrado: true, qtdNotas: 1, ltv: 15_000 });
    expect((await clientes()).filter((x) => x.nome.toLowerCase().includes("lia"))).toHaveLength(1);
  });

  it("outra conta não vê, não edita e não exclui clientes de ninguém", async () => {
    await new AuthService(c.repos).ensureUser("outra@x.com", "Outra", "senha-outra");
    const { cookie, userId } = await entrar("outra@x.com", "senha-outra");
    await c.repos.profile.upsert(userId, DEMO_PROFILE);
    const ze = (await clientes()).find((x) => x.nome === "Oficina do Zé")!;
    expect(await clientes(cookie)).toEqual([]);
    expect((await api(cookie, "PATCH", `/api/crm/clients/${ze.id}`, { nome: "Roubado" })).statusCode).toBe(404);
    expect((await api(cookie, "DELETE", `/api/crm/clients/${ze.id}`)).statusCode).toBe(404);
    // O mesmo documento pode existir em outra conta.
    expect((await api(cookie, "POST", "/api/crm/clients", { nome: "Zé da outra conta", documento: CPF })).statusCode).toBe(201);
    expect((await api(cookie, "POST", "/api/ledger/notas", { dataEmissao: NOW, clienteId: ze.id, descricao: "x", valor: 100 })).statusCode).toBe(404);
  });
});

describe("notas e despesas lançadas à mão", () => {
  it("cria nota com o teto atualizado, vencimento e CNAE padrão, e avisa duplicata", async () => {
    const antes = (await api(demo, "GET", "/api/treasury/limit")).json().acumulado;
    const r = await api(demo, "POST", "/api/ledger/notas", { dataEmissao: "2026-11-25", tomadorNome: "Bar do Português", tomadorDoc: "60.384.715/0001-17", descricao: "Quadro de luz", valor: 120_000 });
    expect(r.statusCode).toBe(201);
    const { nota, limite } = r.json();
    expect(nota).toMatchObject({ runId: null, tomadorDoc: "60384715000117", tomadorTipo: "PJ", cnae: DEMO_PROFILE.cnaePrincipal, vencimento: "2026-12-02", pago: false });
    expect(limite.acumulado).toBe(antes + 120_000);
    const dup = await api(demo, "POST", "/api/ledger/notas", { dataEmissao: "2026-11-25", tomadorNome: "Outro nome", tomadorDoc: "60384715000117", descricao: "Quadro", valor: 120_000 });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error).toBe("POSSIBLE_DUPLICATE");
    expect((await api(demo, "POST", "/api/ledger/notas", { dataEmissao: "2026-11-25", tomadorDoc: "60384715000117", tomadorNome: "Outro", descricao: "Quadro", valor: 120_000, permitirDuplicata: true })).statusCode).toBe(201);
  });

  it("nota de cliente cadastrado usa o nome e o documento do cadastro", async () => {
    const ze = (await clientes()).find((x) => x.nome === "Oficina do Zé")!;
    const { nota } = (await api(demo, "POST", "/api/ledger/notas", { dataEmissao: "2026-11-26", clienteId: ze.id, descricao: "Revisão", valor: 50_000, pago: true, vencimento: "2026-11-30" })).json();
    expect(nota).toMatchObject({ tomadorNome: "Oficina do Zé", tomadorDoc: CPF, tomadorTipo: "PF", pago: true, vencimento: "2026-11-30" });
    expect((await clientes()).find((x) => x.id === ze.id)).toMatchObject({ qtdNotas: 1, emAberto: 0 });
  });

  it("recusa entrada inválida", async () => {
    const base = { dataEmissao: "2026-11-26", tomadorNome: "Fulano", descricao: "x", valor: 100 };
    expect((await api(demo, "POST", "/api/ledger/notas", { ...base, valor: 0 })).statusCode).toBe(400);
    expect((await api(demo, "POST", "/api/ledger/notas", { ...base, tomadorNome: undefined })).statusCode).toBe(400);
    expect((await api(demo, "POST", "/api/ledger/notas", { ...base, tomadorDoc: "123" })).statusCode).toBe(400);
    expect((await api(demo, "POST", "/api/ledger/notas", { ...base, vencimento: "2026-11-01" })).statusCode).toBe(400);
    expect((await api(demo, "POST", "/api/ledger/notas", { ...base, dataEmissao: "2026-02-30" })).statusCode).toBe(400);
    expect((await api(demo, "POST", "/api/ledger/notas", { ...base, runId: "r_x" })).statusCode).toBe(400);
  });

  it("cria, corrige e exclui despesa; corrige o documento de uma nota", async () => {
    const r = await api(demo, "POST", "/api/ledger/despesas", { data: "2026-11-27", fornecedorNome: "Casa do Eletricista", descricao: "Fios e disjuntores", valor: 23_450 });
    expect(r.statusCode).toBe(201);
    const { despesa } = r.json();
    expect(despesa).toMatchObject({ fornecedorDoc: null, valor: 23_450 });
    expect((await api(demo, "POST", "/api/ledger/despesas", { data: "2026-11-27", fornecedorNome: "Casa do Eletricista", descricao: "x", valor: 23_450 })).statusCode).toBe(409);
    const ed = await api(demo, "PATCH", `/api/ledger/despesas/${despesa.id}`, { valor: 24_000, fornecedorDoc: "71.834.026/0001-83" });
    expect(ed.json()).toMatchObject({ valor: 24_000, fornecedorDoc: "71834026000183" });
    expect((await api(demo, "PATCH", `/api/ledger/despesas/${despesa.id}`, { fornecedorDoc: "999" })).statusCode).toBe(400);
    expect((await api(demo, "DELETE", `/api/ledger/despesas/${despesa.id}`)).json()).toEqual({ ok: true });

    const nota = (await api(demo, "PATCH", "/api/ledger/notas/s05", { tomadorDoc: null })).json();
    expect(nota).toMatchObject({ tomadorDoc: null, tomadorTipo: "DESCONHECIDO" });
    expect((await api(demo, "PATCH", "/api/ledger/notas/s05", { vencimento: "2026-01-01" })).statusCode).toBe(400);
  });

  it("a exportação traz os clientes e o reset da demonstração os apaga", async () => {
    const exp = (await api(demo, "GET", "/api/account/export")).json();
    expect(exp.clientes.map((x: { nome: string }) => x.nome)).toContain("Oficina do Zé");
    expect(exp.clientes[0].userId).toBeUndefined();
    await app.inject({ method: "POST", url: "/api/demo/reset", headers: { "x-admin-token": "t", cookie: demo } });
    expect((await clientes()).every((x) => !x.cadastrado)).toBe(true);
  });
});

// ───── chat ─────

const rules = defaultRules();
const ledger = buildDemoLedger();
const cadastrados = [{ id: "cl_ze", nome: "Oficina do Zé", documento: CPF, tipo: "PF" as const, telefone: null, email: null, observacao: null }];
const ctx: ChatToolContext = { now: NOW, profile: DEMO_PROFILE, ledger, rules, http: createHttpClient(async () => { throw new Error("sem rede"); }), clientes: cadastrados };

describe("carteira", () => {
  it("cadastro sem notas entra com zero; clientes das notas continuam", () => {
    const { clientes: cart } = buildCarteira(cadastrados, ledger.notas, NOW);
    expect(cart.find((x) => x.id === "cl_ze")).toMatchObject({ qtdNotas: 0, cadastrado: true, ultimaNota: null });
    expect(cart.filter((x) => !x.cadastrado)).toHaveLength(6);
  });
});

describe("preparar_cliente e preparar_registro: só propõem", () => {
  it("CRIAR valida o documento, recusa repetido e devolve o botão com os dados", async () => {
    const r = await prepararCliente.run({ operacao: "CRIAR", nome: "Lúcia Ramos", documento: "529.982.247-25" }, { ...ctx, clientes: [] });
    expect(r.acao).toMatchObject({ tipo: "CRIAR_CLIENTE", cliente: { nome: "Lúcia Ramos", documento: CPF }, rotulo: "Cadastrar Lúcia Ramos (CPF 529.982.247-25)" });
    expect((r.acao as { chave: string }).chave).toMatch(/^[0-9a-f]{16}$/);
    expect((await prepararCliente.run({ operacao: "CRIAR", nome: "X Y", documento: "52998224700" }, ctx)).ok).toBe(false);
    expect((await prepararCliente.run({ operacao: "CRIAR", nome: "Zé", documento: CPF }, ctx)).ok).toBe(false); // já cadastrado
  });

  it("EDITAR muda só o que foi dito; cliente só das notas vira cadastro", async () => {
    const ed = await prepararCliente.run({ operacao: "EDITAR", cliente: "oficina do ze", telefone: "21 98888-7777" }, ctx);
    expect(ed.acao).toMatchObject({ tipo: "EDITAR_CLIENTE", id: "cl_ze", patch: { telefone: "21 98888-7777" } });
    const novo = await prepararCliente.run({ operacao: "EDITAR", cliente: "Padaria", telefone: "2122223333" }, ctx);
    expect(novo.acao).toMatchObject({ tipo: "CRIAR_CLIENTE", cliente: { nome: "Padaria Pão Carioca Ltda", documento: "71834026000183", telefone: "2122223333" } });
    expect((await prepararCliente.run({ operacao: "EDITAR", cliente: "Zé" }, ctx)).ok).toBe(false);
    expect((await prepararCliente.run({ operacao: "EDITAR", cliente: "Ltda", nome: "X" }, ctx)).ok).toBe(false); // ambíguo
  });

  it("EXCLUIR só vale para cadastro e avisa que as notas ficam", async () => {
    expect((await prepararCliente.run({ operacao: "EXCLUIR", cliente: "Oficina" }, ctx)).acao).toEqual({ tipo: "EXCLUIR_CLIENTE", id: "cl_ze", rotulo: "Excluir o cadastro de Oficina do Zé" });
    expect((await prepararCliente.run({ operacao: "EXCLUIR", cliente: "Mariana" }, ctx)).ok).toBe(false);
  });

  it("REGISTRAR_NOTA e REGISTRAR_DESPESA levam o valor em centavos e o nome do cadastro", async () => {
    const n = await prepararRegistro.run({ operacao: "CRIAR", tipo: "NOTA", valor_reais: 850.5, nome: "oficina do zé", descricao: "Troca de disjuntor", data: "2026-11-27" }, ctx);
    expect(n.acao).toMatchObject({ tipo: "REGISTRAR_NOTA", nota: { clienteId: "cl_ze", tomadorNome: "Oficina do Zé", tomadorDoc: CPF, valor: 85_050, dataEmissao: "2026-11-27" }, rotulo: "Registrar a nota de R$ 850,50 para Oficina do Zé (27/11/2026)" });
    expect(n.facts.find((f) => f.tipo === "BRL")).toMatchObject({ valor: 85_050, fonteId: "PROPOSTA" });
    const d = await prepararRegistro.run({ operacao: "CRIAR", tipo: "DESPESA", valor_reais: 120, nome: "Casa do Eletricista", descricao: "Fios" }, ctx);
    expect(d.acao).toMatchObject({ tipo: "REGISTRAR_DESPESA", despesa: { data: NOW, valor: 12_000, fornecedorDoc: null } });
    expect((await prepararRegistro.run({ operacao: "CRIAR", tipo: "NOTA", nome: "X Y", descricao: "Y Z" }, ctx)).erroParaModelo).toMatch(/valor/);
    // Igual a s11 (mesmo cliente, valor e data): o botão diz "mesmo assim".
    const dup = await prepararRegistro.run({ operacao: "CRIAR", tipo: "NOTA", valor_reais: 4300, nome: "Academia Movimento Flamengo Ltda", documento: CNPJ_ACADEMIA, descricao: "Serviço", data: "2026-10-28" }, ctx);
    expect(dup.acao).toMatchObject({ permitirDuplicata: true, rotulo: expect.stringMatching(/^Registrar mesmo assim/) });
  });

  it("EDITAR_REGISTRO corrige só o que mudou e nunca grava", async () => {
    const r = await prepararRegistro.run({ operacao: "EDITAR", tipo: "NOTA", id: "s11", valor_reais: 4500 }, ctx);
    expect(r.acao).toMatchObject({ tipo: "EDITAR_REGISTRO", registro: "nota", id: "s11", patch: { valor: 450_000 }, rotulo: "Corrigir a nota de R$ 4.300,00 de Academia Movimento Flamengo Ltda: valor para R$ 4.500,00" });
    expect(ledger.notas.find((x) => x.id === "s11")!.valor).toBe(430_000);
    expect((await prepararRegistro.run({ operacao: "EDITAR", tipo: "NOTA", id: "s11", valor_reais: 4300 }, ctx)).ok).toBe(false);
    expect((await prepararRegistro.run({ operacao: "EDITAR", tipo: "NOTA", id: "nope", valor_reais: 1 }, ctx)).ok).toBe(false);
    expect((await prepararRegistro.run({ operacao: "EDITAR", tipo: "NOTA", id: "s11", vencimento: "2026-01-01" }, ctx)).ok).toBe(false);
  });

  it("preparar_acao volta uma nota paga para em aberto", async () => {
    expect((await prepararAcao.run({ tipo: "MARCAR_NOTA_ABERTA", id: "s01" }, ctx)).acao).toMatchObject({ tipo: "MARCAR_NOTA_ABERTA", notaId: "s01" });
    expect((await prepararAcao.run({ tipo: "MARCAR_NOTA_ABERTA", id: "s11" }, ctx)).ok).toBe(false);
  });

  it("pedidos de cadastro e lançamento exigem as ferramentas novas", () => {
    const nomes = (m: string) => detectIntents(m).map((i) => i.nome);
    expect(nomes("cadastra o cliente João da Silva")).toContain("CADASTRO");
    expect(nomes("exclui o cliente Padaria")).toContain("CADASTRO");
    expect(nomes("lança uma despesa com material")).toContain("LANCAMENTO");
    expect(nomes("corrige o valor da nota da academia")).toContain("LANCAMENTO");
    expect(nomes("quanto falta pro teto?")).not.toContain("CADASTRO");
  });
});

describe("loop: cadastro vira botão e o texto não pode dizer que cadastrou", () => {
  let n = 0;
  const use = (name: string, input: unknown): AnthropicMessageLike => ({ content: [{ type: "tool_use", id: `x${++n}`, name, input }], stop_reason: "tool_use" });
  const responder = (texto: string, evidencias: string[]) => use("responder", { escopo: "MEI_RIO", paragrafos: [{ texto, evidencias }], perguntas_ao_usuario: [], acoes_propostas: [] });

  it("'cadastra o cliente…' → preparar_cliente, botão CRIAR_CLIENTE; 'cadastrei' é bloqueado", async () => {
    const res = await runChatTurn({ mensagem: "cadastra o cliente Lúcia Ramos, CPF 529.982.247-25" }, {
      model: new ReplayModelClient([
        use("preparar_cliente", { operacao: "CRIAR", nome: "Lúcia Ramos", documento: "529.982.247-25" }),
        responder("Pronto, cadastrei {{f:F1}}.", ["F1"]),
        responder("O botão para cadastrar {{f:F1}} está abaixo. Confira e confirme nele.", ["F1"]),
      ]),
      rules, tools: CHAT_TOOLS, now: NOW, profile: DEMO_PROFILE, ledger, http: ctx.http, clientes: [],
    });
    expect(res.trace.some((e) => e.details?.code === "ACTION_CLAIM")).toBe(true);
    expect(res.status).toBe("OK");
    expect(res.acoesPropostas).toEqual([expect.objectContaining({ tipo: "CRIAR_CLIENTE", cliente: expect.objectContaining({ documento: CPF }) })]);
  });
});
