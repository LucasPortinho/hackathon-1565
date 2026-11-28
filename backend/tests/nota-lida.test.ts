import { describe, expect, it } from "vitest";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { ReplayModelClient } from "./fixtures/model.js";
import { runAgent } from "../src/agent/graph.js";
import { buildTools } from "../src/agent/tools.js";
import { rotatePng } from "../src/agent/imagem.js";
import { extractDocument } from "../src/agent/extract.js";
import { describeRun } from "../src/chat/service.js";
import { handleToolCall, initialRunState } from "../src/harness/index.js";
import { conferirChave, detectarPapel, parteNota } from "../src/harness/papel.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import type { AgentRunRequest, MeiProfile } from "../src/contracts/index.js";
import type { RunContext } from "../src/harness/context.js";
import { NOW, fakeClock } from "./helpers.js";

const ALESSANDRA = "38492223000196";
const CLIENTE = "60384715000117";
const RAFAEL = DEMO_PROFILE.cnpj;
const toolUse = (name: string, input: unknown, id = "tu") => ({ content: [{ type: "tool_use" as const, id, name, input }], stop_reason: "tool_use" });

/** O DANFSe do trace real: Alessandra (Brasília) emitiu R$ 23.487,90 de biscoitos. */
const nfse = (over: Record<string, unknown> = {}) => ({
  caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "Padaria Pão Carioca", contraparte_doc: CLIENTE,
  descricao_fatos: "Venda de biscoitos artesanais.", bairro_rj: null,
  itens: [{ descricao: "Biscoitos", quantidade: 1, valor_unitario: 23487.9, valor_total_item: 23487.9 }],
  valor_total: 23487.9, data_documento: "2026-11-10", numero_auto_ou_guia: null, tributo_cobrado: null, competencias: null,
  base_calculo: null, aliquota: null, data_ciencia: null, data_vencimento: null, confianca_leitura: 0.93,
  documento_tipo: "NFSE",
  emitente: { nome: "ALESSANDRA BISCOITOS", documento: "38.492.223/0001-96", municipio: "Brasília", uf: "DF" },
  tomador: { nome: "Padaria Pão Carioca Ltda", documento: "60.384.715/0001-17", municipio: "Rio de Janeiro", uf: "RJ" },
  numero_nfse: "152", chave_acesso: null, serie_dps: "1", competencia: "2026-11", data_emissao: "2026-11-10",
  codigo_servico: "17.11.01", codigo_servico_descricao: "Fabricação de biscoitos", cnae_nota: "1091-1/02",
  municipio_incidencia: "Brasília", iss_retido: false, valor_servico: 23487.9, valor_liquido: 23487.9,
  discriminacao: "Biscoitos conforme pedido.",
  ...over,
});

const profile = (over: Partial<MeiProfile> = {}): MeiProfile => ({ ...DEMO_PROFILE, ...over });
function req(p: MeiProfile = DEMO_PROFILE): AgentRunRequest {
  return { input: { kind: "image", mediaType: "image/jpeg", base64: "AAAA", caption: "veja esta nota" }, profile: p, ledger: buildDemoLedger(), now: NOW };
}
const run = (responses: unknown[], p?: MeiProfile) =>
  runAgent(req(p), { rules: defaultRules(), model: new ReplayModelClient(responses as never), now: NOW, runId: "r_nota1", clock: fakeClock() });

/** PNG RGB 8 bits, filtro 0, pixel (x,y) = [x+10, y+10, 11]. */
function makePng(w: number, h: number): Buffer {
  const rows: number[] = [];
  for (let y = 0; y < h; y++) { rows.push(0); for (let x = 0; x < w; x++) rows.push(x + 10, y + 10, 11); }
  const ck = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body)); return Buffer.concat([len, body, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ck("IHDR", ihdr), ck("IDAT", deflateSync(Buffer.from(rows))), ck("IEND", Buffer.alloc(0))]);
}
const idatOf = (png: Buffer) => { const i = png.indexOf("IDAT"); return png.subarray(i + 4, i + 4 + png.readUInt32BE(i - 4)); };

describe("papel da nota (código, por CNPJ só com dígitos)", () => {
  const e = (doc: string | null, nome?: string) => parteNota({ nome, documento: doc });
  it("emitente = perfil → EMITIDA; tomador = perfil → RECEBIDA; nenhum → DE_TERCEIROS", () => {
    expect(detectarPapel({ emitente: e("48.173.629/0001-60"), tomador: e(CLIENTE) }, DEMO_PROFILE)).toBe("EMITIDA_PELO_MEI");
    expect(detectarPapel({ emitente: e(ALESSANDRA), tomador: e("48173629000160") }, DEMO_PROFILE)).toBe("RECEBIDA_PELO_MEI");
    expect(detectarPapel({ emitente: e(ALESSANDRA), tomador: e(CLIENTE) }, DEMO_PROFILE)).toBe("DE_TERCEIROS");
  });
  it("CPF mascarado do tomador não impede DE_TERCEIROS; nome igual ao do MEI resolve sem documento", () => {
    expect(detectarPapel({ emitente: e(ALESSANDRA), tomador: e("***.456.789-**", "Cliente") }, DEMO_PROFILE)).toBe("DE_TERCEIROS");
    expect(detectarPapel({ emitente: e(ALESSANDRA), tomador: e(null, "Rafael Souza Instalacoes Eletricas") }, DEMO_PROFILE)).toBe("RECEBIDA_PELO_MEI");
  });
  it("perfil sem CNPJ, ou emitente ilegível → INDEFINIDO", () => {
    expect(detectarPapel({ emitente: e(ALESSANDRA), tomador: e(CLIENTE) }, profile({ cnpj: "" }))).toBe("INDEFINIDO");
    expect(detectarPapel({ emitente: e(null), tomador: e(CLIENTE) }, DEMO_PROFILE)).toBe("INDEFINIDO");
  });
});

describe("CNAE fora da tabela não bloqueia a auditoria", () => {
  it("vira aviso e o enquadramento segue PERMITIDO", () => {
    const rules = defaultRules();
    const ctx: RunContext = { runId: "r_x", profile: DEMO_PROFILE, ledger: buildDemoLedger(), now: NOW, rawInputText: "fiz um serviço", state: initialRunState(), rules };
    const ext = handleToolCall("classify_and_extract_document", {
      caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "João", contraparte_doc: null, descricao_fatos: "Serviço de pintura.", bairro_rj: null,
      itens: [], valor_total: 500, data_documento: null, numero_auto_ou_guia: null, tributo_cobrado: null, competencias: null,
      base_calculo: null, aliquota: null, data_ciencia: null, data_vencimento: null, confianca_leitura: 0.9,
    }, ctx);
    expect(ext.status).toBe("PASS");
    const a = handleToolCall("audit_rio_fiscal_compliance", { cnae_sugerido: "9999-9/99", descricao_atividade: "pintura", notificacao_tipo: null, argumento_fatos: null }, { ...ctx, state: ext.nextState });
    expect(a.status).toBe("PASS");
    expect(a.nextState.audit?.enquadramento).toBe("PERMITIDO");
    expect(a.nextState.audit?.avisos?.[0]).toMatch(/9999-9\/99 não consta como ocupação MEI/);
    const sem = handleToolCall("audit_rio_fiscal_compliance", { cnae_sugerido: null, descricao_atividade: "pintura", notificacao_tipo: null, argumento_fatos: null }, { ...ctx, state: ext.nextState });
    expect(sem.status).toBe("PASS");
  });
});

describe("guards da extração de NFS-e", () => {
  const ctx = (): RunContext => ({ runId: "r_g", profile: DEMO_PROFILE, ledger: buildDemoLedger(), now: NOW, rawInputText: "", state: initialRunState(), rules: defaultRules() });
  it("CNPJ do emitente com dígito inválido bloqueia (Módulo 11); CPF mascarado passa", () => {
    const ruim = handleToolCall("classify_and_extract_document", nfse({ emitente: { nome: "X", documento: "38.492.223/0001-97" } }), ctx());
    expect(ruim.status).toBe("BLOCKED");
    expect(ruim.guardResults.some((g) => !g.ok && g.code === "DOC_DV")).toBe(true);
    const ok = handleToolCall("classify_and_extract_document", nfse({ tomador: { nome: "Maria", documento: "***.456.789-**" } }), ctx());
    expect(ok.status).toBe("PASS");
  });
  it("soma dos itens e líquido continuam conferidos", () => {
    const soma = handleToolCall("classify_and_extract_document", nfse({ itens: [{ descricao: "A", quantidade: 1, valor_unitario: 100, valor_total_item: 100 }] }), ctx());
    expect(soma.guardResults.some((g) => !g.ok && g.code === "MATH_SUM")).toBe(true);
    const liq = handleToolCall("classify_and_extract_document", nfse({ valor_liquido: 20000 }), ctx());
    expect(liq.guardResults.some((g) => !g.ok && g.code === "MATH_LIQUIDO")).toBe(true);
  });
});

describe("run de NFS-e: NOTA_LIDA", () => {
  it("reproduz o trace: nota de outra MEI → DE_TERCEIROS, sem bloqueio de CNAE, sem registro, com explicação e 1 ação", async () => {
    // O modelo ainda tenta auditar com o CNAE 1091-1/02 (que o app não tinha): não pode barrar.
    const r = await run([
      toolUse("classify_and_extract_document", nfse()),
      toolUse("audit_rio_fiscal_compliance", { cnae_sugerido: "1091-1/02", descricao_atividade: "Biscoitos", notificacao_tipo: null, argumento_fatos: null }, "tu2"),
    ]);
    expect(r.status).toBe("COMPLETED");
    expect(r.metrics.blocks).toBe(0);
    expect(r.ledgerDelta).toBeNull();
    expect(r.deliverable?.kind).toBe("NOTA_LIDA");
    if (r.deliverable?.kind !== "NOTA_LIDA") return;
    const l = r.deliverable.lida;
    expect(l.papel).toBe("DE_TERCEIROS");
    expect(l.valor).toBe(2348790);
    expect(l.nota.emitente.doc).toBe(ALESSANDRA);
    expect(l.nota.codigoTributacao).toBe("17.11.01");
    expect(l.acoes).toHaveLength(1);
    expect(l.acoes[0].tipo).toBe("REGISTRAR_DESPESA");
    expect(l.acoes[0].rotulo).toMatch(/minha/);
    const chat = describeRun(r);
    expect(chat.text).toMatch(/emitida por ALESSANDRA BISCOITOS \(CNPJ\/CPF 38\.492\.223\/0001-96\)/);
    expect(chat.text).toMatch(/não é do seu CNPJ \(48\.173\.629\/0001-60\)/);
    expect(chat.text).not.toMatch(/Não consegui concluir com segurança/);
    expect(chat.acoes).toHaveLength(1);
  });

  it("emitida pelo MEI → receita, ação REGISTRAR_NOTA com chave, aviso de CNAE fora da tabela e impacto no teto", async () => {
    const r = await run([toolUse("classify_and_extract_document", nfse({
      emitente: { nome: "RAFAEL SOUZA", documento: RAFAEL }, cnae_nota: "9999-9/99",
    }))]);
    if (r.deliverable?.kind !== "NOTA_LIDA") throw new Error("esperava NOTA_LIDA");
    const l = r.deliverable.lida;
    expect(l.papel).toBe("EMITIDA_PELO_MEI");
    expect(r.caso).toBe("NOTA_SERVICO_RECEITA");
    expect(l.acoes).toHaveLength(1);
    const a = l.acoes[0];
    expect(a.tipo).toBe("REGISTRAR_NOTA");
    expect(a.chave).toMatch(/^[0-9a-f]{16}$/);
    if (a.tipo === "REGISTRAR_NOTA") { expect(a.nota.tomadorNome).toBe("Padaria Pão Carioca Ltda"); expect(a.nota.valor).toBe(2348790); }
    expect(l.avisos.some((x) => /9999-9\/99 não consta como ocupação MEI/.test(x))).toBe(true);
    expect(l.avisos.some((x) => /uso do teto/.test(x))).toBe(true);
  });

  it("recebida pelo MEI → despesa com o emitente como fornecedor", async () => {
    const r = await run([toolUse("classify_and_extract_document", nfse({ tomador: { nome: "Rafael", documento: RAFAEL } }))]);
    if (r.deliverable?.kind !== "NOTA_LIDA") throw new Error("esperava NOTA_LIDA");
    expect(r.deliverable.lida.papel).toBe("RECEBIDA_PELO_MEI");
    expect(r.caso).toBe("NOTA_INSUMO_DESPESA");
    const a = r.deliverable.lida.acoes[0];
    expect(a.tipo).toBe("REGISTRAR_DESPESA");
    if (a.tipo === "REGISTRAR_DESPESA") expect(a.despesa.fornecedorDoc).toBe(ALESSANDRA);
  });

  it("perfil sem CNPJ → INDEFINIDO, duas ações (emiti / recebi)", async () => {
    const r = await run([toolUse("classify_and_extract_document", nfse())], profile({ cnpj: "", incompleto: true }));
    if (r.deliverable?.kind !== "NOTA_LIDA") throw new Error("esperava NOTA_LIDA");
    expect(r.deliverable.lida.papel).toBe("INDEFINIDO");
    expect(r.deliverable.lida.perfilSemCnpj).toBe(true);
    expect(r.deliverable.lida.acoes.map((a) => a.tipo).sort()).toEqual(["REGISTRAR_DESPESA", "REGISTRAR_NOTA"]);
  });

  it("leitura incerta: NEEDS_REVIEW, diz o que não leu, sem ações e sem inventar", async () => {
    const ruim = toolUse("classify_and_extract_document", nfse({
      confianca_leitura: 0.4, valor_total: null, valor_servico: null, valor_liquido: null, itens: [],
      emitente: { nome: null, documento: null }, data_emissao: null, data_documento: null,
    }));
    const r = await run([ruim, ruim]); // 1ª leitura + releitura (escalonamento), ambas ruins
    expect(r.status).toBe("NEEDS_REVIEW");
    if (r.deliverable?.kind !== "NOTA_LIDA") throw new Error("esperava NOTA_LIDA");
    const l = r.deliverable.lida;
    expect(l.acoes).toHaveLength(0);
    expect(l.camposNaoLidos).toEqual(expect.arrayContaining(["valor da nota", "CNPJ/CPF do emitente", "data de emissão"]));
    const chat = describeRun(r);
    expect(chat.text).toMatch(/Não consegui ler com segurança: valor da nota/);
    expect(chat.text).toMatch(/PDF ou o XML/);
  });

  it("extração isolada: extractDocument devolve input, normalizado e papel", async () => {
    const m = new ReplayModelClient([toolUse("classify_and_extract_document", nfse())] as never);
    const out = await extractDocument(req().input, defaultRules(), m, { profile: DEMO_PROFILE, now: NOW });
    expect(out.ok).toBe(true);
    expect(out.papel).toBe("DE_TERCEIROS");
    expect(out.normalized?.nota?.emitente.doc).toBe(ALESSANDRA);
  });
});


describe("escalonamento da leitura (Haiku → modelo de visão)", () => {
  const ruim = () => toolUse("classify_and_extract_document", nfse({ confianca_leitura: 0.5 }));
  it("confiança baixa: relê com modelIdVisao, tool_choice auto + lembrete, e registra o modelo no trace", async () => {
    const model = new ReplayModelClient([ruim(), toolUse("classify_and_extract_document", nfse())] as never);
    const rules = defaultRules();
    const r = await runAgent(req(), { rules, model, now: NOW, runId: "r_esc", clock: fakeClock() });
    expect(model.calls).toHaveLength(2);
    expect(model.calls[0].model).toBe(rules.params.modelId);
    expect(model.calls[0].tool_choice).toEqual({ type: "tool", name: "classify_and_extract_document" });
    expect(model.calls[1].model).toBe(rules.params.modelIdVisao);
    expect(model.calls[1].tool_choice).toEqual({ type: "auto" });
    expect(String(model.calls[1].system)).toMatch(/Chame classify_and_extract_document agora/);
    const esc = r.trace.find((e) => e.type === "MODEL_ESCALATION");
    expect(esc?.details).toMatchObject({ para: rules.params.modelIdVisao });
    expect(r.trace.filter((e) => e.type === "TOOL_CALL").map((e) => e.details?.modelo)).toEqual([rules.params.modelId, rules.params.modelIdVisao]);
    expect(r.deliverable?.kind).toBe("NOTA_LIDA");
    if (r.deliverable?.kind === "NOTA_LIDA") expect(r.deliverable.lida.confiancaLeitura).toBe(0.93);
  });
  it("leitura boa não escala; texto digitado nunca escala", async () => {
    const m1 = new ReplayModelClient([toolUse("classify_and_extract_document", nfse())] as never);
    await runAgent(req(), { rules: defaultRules(), model: m1, now: NOW, runId: "r_ok", clock: fakeClock() });
    expect(m1.calls).toHaveLength(1);
    const m2 = new ReplayModelClient([ruim()] as never);
    await runAgent({ ...req(), input: { kind: "text", text: "nota de 500 reais" } }, { rules: defaultRules(), model: m2, now: NOW, runId: "r_tx", clock: fakeClock() });
    expect(m2.calls).toHaveLength(1);
  });
  it("documento_rotacionado + falha: gira o PNG 90° e relê; o 2º pedido leva a imagem girada", async () => {
    const png = makePng(2, 3);
    const rotated = rotatePng(png, 90);
    expect(rotated).not.toBeNull();
    expect(rotatePng(rotated!, 270)!.equals(png)).toBe(true); // ida e volta devolve a mesma imagem
    // 90° horário de uma imagem 2x3: a nova imagem é 3x2 e a 1ª linha é a 1ª coluna lida de baixo para cima.
    const novo = inflateSync(idatOf(rotated!));
    expect(rotated!.readUInt32BE(16)).toBe(3);
    expect([...novo.subarray(1, 10)]).toEqual([10, 12, 11, 10, 11, 11, 10, 10, 11]);
    const model = new ReplayModelClient([
      toolUse("classify_and_extract_document", nfse({ confianca_leitura: 0.3, documento_rotacionado: true })),
      toolUse("classify_and_extract_document", nfse({ documento_rotacionado: false })),
    ] as never);
    const r = await runAgent({ ...req(), input: { kind: "image", mediaType: "image/png", base64: png.toString("base64") } }, { rules: defaultRules(), model, now: NOW, runId: "r_rot", clock: fakeClock() });
    const img = (c: Record<string, unknown>) => (c.messages as { content: { type: string; source?: { data: string } }[] }[])[0].content.find((b) => b.type === "image")!.source!.data;
    expect(img(model.calls[0])).toBe(png.toString("base64"));
    expect(img(model.calls[1])).toBe(rotated!.toString("base64"));
    expect(r.trace.find((e) => e.type === "MODEL_ESCALATION")?.details).toMatchObject({ rotacao: 90 });
  });
});

describe("chave de acesso e schema", () => {
  const chave = "33045571248173629000160000000000015826102894580820";
  it("limpa espaços e caracteres invisíveis; confere CNPJ e número; descarta e avisa se não bater", () => {
    expect(conferirChave(`${chave.slice(0, 20)} \u200B${chave.slice(20)}`, "48173629000160", "158").chave).toBe(chave);
    expect(conferirChave(chave, "38492223000196", "158")).toMatchObject({ chave: null, aviso: expect.stringMatching(/CNPJ do emitente/) });
    expect(conferirChave(chave, "48173629000160", "999")).toMatchObject({ chave: null, aviso: expect.stringMatching(/número da nota/) });
    // zero a mais na sequência de zeros do número: refeito a partir do número lido, com o final (AAMM) conferido
    const com51 = chave.slice(0, 30) + "0" + chave.slice(30);
    expect(conferirChave(com51, "48173629000160", "158", { competencia: "2026-10" })).toMatchObject({ chave, aviso: expect.stringMatching(/refeito/) });
    expect(conferirChave(com51, "48173629000160", "158", { competencia: "2026-03" }).chave).toBeNull(); // AAMM não confere
    expect(conferirChave(chave.slice(1), null, null)).toMatchObject({ chave: null, aviso: expect.stringMatching(/49 dígitos/) });
  });
  it("o JSON schema enviado ao modelo exige os campos de nota (anuláveis)", () => {
    const t = buildTools(defaultRules()).find((x) => x.name === "classify_and_extract_document")!;
    const req = t.input_schema.required as string[];
    for (const k of ["emitente", "tomador", "valor_servico", "valor_liquido", "iss_retido", "codigo_servico", "municipio_incidencia", "competencia", "documento_rotacionado"]) expect(req).toContain(k);
  });
});
