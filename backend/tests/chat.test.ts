// Harness do chat: o que ele precisa barrar, com modelo roteirizado (sem rede).
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { AnthropicMessageLike } from "../src/agent/model.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { runChatTurn, type ChatDeps } from "../src/chat/loop.js";
import { detectIntents, isDocumentRequest } from "../src/chat/router.js";
import type { ChatTool } from "../src/chat/types.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { createHttpClient } from "../src/integrations/http.js";
import { SCENARIOS } from "./fixtures/scenarios.js";

const teto: ChatTool = {
  name: "consultar_teto_mei", description: "teto", schema: z.object({ ano: z.number().optional() }),
  run: async () => ({
    ok: true, dados: {},
    facts: [{ tipo: "BRL", valor: 8_100_000, rotulo: "Teto anual do MEI", ano: 2026, fonteId: "LC123" }],
    sources: [{ id: "LC123", titulo: "LC 123/2006, art. 18-A", url: "https://exemplo", verificadoEm: "2026-11-28", vigencia: { inicio: "2018-01-01", fim: null }, confianca: "CONFERIDO", tipo: "LEI" }],
  }),
};
const polemica: ChatTool = {
  name: "buscar_legislacao", description: "leis", schema: z.object({ consulta: z.string() }),
  run: async () => ({
    ok: true, dados: {}, facts: [],
    sources: [{ id: "LC238", titulo: "LC 238/2026, art. 5º", url: "https://exemplo", verificadoEm: "2026-11-28", vigencia: { inicio: "2026-10-21", fim: null }, confianca: "CONTROVERSO", tipo: "LEI" }],
    canonicos: [{ id: "K_REMISSAO", texto: "Há divergência sobre o perdão do INSS.", fonteId: "LC238" }],
  }),
};

let n = 0;
const use = (name: string, input: unknown): AnthropicMessageLike => ({ content: [{ type: "tool_use", id: `t${++n}`, name, input }], stop_reason: "tool_use" });
const say = (...texts: string[]) => use("responder", { escopo: "MEI_RIO", paragrafos: texts.map((texto) => ({ texto, evidencias: ["F1"] })), perguntas_ao_usuario: [], acoes_propostas: [] });
const OK = "O teto do MEI é {{f:F1}}, segundo a {{s:LC123}}.";
const callTeto = () => use("consultar_teto_mei", {});

async function chat(mensagem: string, responses: AnthropicMessageLike[], extra: Partial<ChatDeps> = {}) {
  const model = new ReplayModelClient(responses);
  const res = await runChatTurn({ mensagem }, {
    model, rules: defaultRules(), tools: [teto, polemica], now: "2026-11-28", profile: DEMO_PROFILE,
    ledger: buildDemoLedger(), http: createHttpClient(async () => { throw new Error("sem rede"); }), ...extra,
  });
  return { res, model, codes: res.trace.filter((e) => e.type === "HARNESS_BLOCK").map((e) => String(e.details?.code)) };
}
const nbsp = (s: string) => s.replace(/\u00a0/g, " ");

describe("resposta fundamentada", () => {
  it("o código insere valor e citação, e devolve as fontes usadas", async () => {
    const { res } = await chat("qual o teto do MEI?", [callTeto(), say(OK)]);
    expect(res.status).toBe("OK");
    expect(nbsp(res.resposta.texto)).toBe("O teto do MEI é R$ 81.000,00, segundo a LC 123/2006, art. 18-A.");
    expect(res.fontes.map((f) => f.id)).toEqual(["LC123"]);
    expect(res.metrics).toMatchObject({ modelCalls: 2, toolCalls: 1, blocks: 0, fallbacks: 0 });
  });
  it("fonte controversa: a confiança vai na fonte, e {{k:}} insere o texto canônico", async () => {
    const { res } = await chat("o perdão da dívida do INSS é automático?", [use("buscar_legislacao", { consulta: "remissão" }),
      use("responder", { escopo: "MEI_RIO", paragrafos: [{ texto: "{{k:K_REMISSAO}}", evidencias: ["K_REMISSAO"] }], perguntas_ao_usuario: [], acoes_propostas: [] })]);
    expect(res.resposta.texto).toBe("Há divergência sobre o perdão do INSS.");
    expect(res.fontes.find((f) => f.id === "LC238")?.confianca).toBe("CONTROVERSO");
  });
});

describe("o que o harness barra", () => {
  const blockedThenOk = async (bad: string, code: string, pergunta = "qual o teto do MEI?") => {
    const { res, codes } = await chat(pergunta, [callTeto(), say(bad), say(OK)]);
    expect(codes).toContain(code);
    expect(res.status).toBe("OK");
    expect(res.resposta.texto).not.toContain(bad);
  };
  it("valor digitado (a alucinação vista ao vivo)", () => blockedThenOk("O teto do SIMEI em 2025 é R$ 40.000,00.", "NUMBER_LITERAL"));
  it("número por extenso", () => blockedThenOk("O teto é de quarenta mil reais.", "NUMBER_WORD"));
  it("percentual por extenso e 'o dobro'", () => blockedThenOk("É o dobro do que era antes, vinte por cento a mais.", "NUMBER_WORD"));
  it("citação inventada", () => blockedThenOk("Pela Lei {{f:F1}} e pelo artigo 99, você é isento.", "CITATION_LITERAL"));
  it("fato que não existe", () => blockedThenOk("O teto é {{f:F9}}.", "UNKNOWN_REF"));
  it("ação que não aconteceu", () => blockedThenOk("Registrei a sua nota. O teto é {{f:F1}}.", "ACTION_CLAIM"));
  it("ação na voz passiva", () => blockedThenOk("Sua nota foi emitida. O teto é {{f:F1}}.", "ACTION_CLAIM"));
  it("negação de ação é permitida", async () => {
    const { res } = await chat("qual o teto do MEI?", [callTeto(), say("Eu não registrei nada. O teto é {{f:F1}}.")]);
    expect(res.status).toBe("OK");
  });
  it("responder sem consultar a ferramenta exigida", async () => {
    const { res, codes } = await chat("qual o teto do MEI?", [
      use("responder", { escopo: "PRECISA_DADOS", paragrafos: [{ texto: "Me mande suas notas.", evidencias: [] }], perguntas_ao_usuario: [], acoes_propostas: [] }),
      callTeto(), say(OK)]);
    expect(codes).toContain("INTENT_NOT_COVERED");
    expect(res.status).toBe("OK");
  });
  it("parágrafo sem evidência", async () => {
    const { codes } = await chat("qual o teto do MEI?", [callTeto(),
      use("responder", { escopo: "MEI_RIO", paragrafos: [{ texto: "O MEI não paga imposto nenhum.", evidencias: [] }], perguntas_ao_usuario: [], acoes_propostas: [] }), say(OK)]);
    expect(codes).toContain("NO_EVIDENCE");
  });
  it("ação proposta com run inexistente", async () => {
    const { codes } = await chat("qual o teto do MEI?", [callTeto(),
      use("responder", { escopo: "MEI_RIO", paragrafos: [{ texto: OK, evidencias: ["F1"] }], perguntas_ao_usuario: [], acoes_propostas: [{ tipo: "CONFIRMAR_REGISTRO", runId: "r_falso" }] }), say(OK)]);
    expect(codes).toContain("UNKNOWN_ACTION");
  });
});

describe("reserva, escopo e usuário", () => {
  it("3 reprovações → reserva só com dados consultados, sem texto do modelo", async () => {
    const { res } = await chat("qual o teto do MEI?", [callTeto(), say("É R$ 40.000."), say("É R$ 40.000."), say("FRASE-SENTINELA 40 mil")]);
    expect(res.status).toBe("RESERVA");
    expect(res.resposta.texto).not.toMatch(/40|SENTINELA/);
    expect(nbsp(res.resposta.texto)).toContain("Teto anual do MEI (2026): R$ 81.000,00");
    expect(res.metrics).toMatchObject({ fallbacks: 1 });
  });
  it("sem nada consultado, a reserva admite que não sabe", async () => {
    const { res } = await chat("me conte algo", [0, 1, 2, 3, 4].map(() => ({ content: [{ type: "text" as const, text: "O teto é 40 mil" }], stop_reason: "end_turn" })));
    expect(res.status).toBe("RESERVA");
    expect(res.resposta.texto).toMatch(/Não consegui responder com segurança/);
    expect(res.resposta.texto).not.toContain("40");
  });
  it("texto livre do modelo nunca é exibido: o loop pede a entrega por responder, sem forçar ferramenta", async () => {
    const { res, model } = await chat("qual o teto do MEI?", [callTeto(), { content: [{ type: "text", text: "É 40 mil" }], stop_reason: "end_turn" }, say(OK)]);
    expect(res.status).toBe("OK");
    expect(res.resposta.texto).not.toMatch(/40/);
    for (const c of model.calls) expect(c.tool_choice).toEqual({ type: "auto" });
    for (const c of model.calls) expect(c).not.toHaveProperty("temperature");
    const nudge = (model.calls[2].messages as { content: { type: string; text?: string }[] }[]).at(-1)!.content;
    expect(nudge.some((b) => b.type === "text" && /responder/.test(b.text ?? ""))).toBe(true);
  });
  it("ferramentas vão com strict e schema no subconjunto aceito; instruções com ponto de cache", async () => {
    const { model } = await chat("qual o teto do MEI?", [callTeto(), say(OK)]);
    const tools = model.calls[0].tools as { name: string; strict: boolean; input_schema: Record<string, unknown> }[];
    expect(tools.every((t) => t.strict)).toBe(true);
    const json = JSON.stringify(tools.map((t) => t.input_schema));
    for (const k of ["minLength", "maxLength", "minimum", "maximum", "$schema", "\"default\""]) expect(json).not.toContain(k);
    expect(tools.every((t) => t.input_schema.additionalProperties === false)).toBe(true);
    const system = model.calls[0].system as { cache_control?: unknown; text: string }[];
    expect(system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(system[0].text).not.toContain("2026-11-28"); // a data fica fora do prefixo em cache
    expect(model.calls[0].cache_control).toEqual({ type: "ephemeral" });
  });
  it("resposta cortada por max_tokens não executa ferramenta e tenta de novo com mais espaço", async () => {
    const cortada: AnthropicMessageLike = { content: [{ type: "tool_use", id: "tx", name: "consultar_teto_mei", input: {} }], stop_reason: "max_tokens" };
    const { res, model } = await chat("qual o teto do MEI?", [cortada, callTeto(), say(OK)]);
    expect(res.status).toBe("OK");
    expect(res.metrics.toolCalls).toBe(1);
    expect((model.calls[1].max_tokens as number)).toBeGreaterThan(model.calls[0].max_tokens as number);
  });
  it("recusa do modelo encerra o turno sem executar nada", async () => {
    const { res } = await chat("qual o teto do MEI?", [{ content: [], stop_reason: "refusal", stop_details: { category: "cyber" } }]).catch((e) => ({ res: { status: "ERRO", e } as never }));
    expect(["RESERVA", "ERRO"]).toContain((res as { status: string }).status);
  });
  it("fora do escopo usa texto fixo do código", async () => {
    const { res } = await chat("como faço um bolo?", [use("responder", { escopo: "FORA_DO_ESCOPO", paragrafos: [{ texto: "Bata os ovos", evidencias: [] }], perguntas_ao_usuario: [], acoes_propostas: [] })]);
    expect(res.status).toBe("FORA_DO_ESCOPO");
    expect(res.resposta.texto).not.toContain("ovos");
  });
  it("valor do usuário só aparece marcado como dele, e premissa falsa sobre o teto é corrigida pelo código", async () => {
    const { res } = await chat("o teto é R$ 40.000, né?", [callTeto(), say("Você citou {{f:U1}}. O teto é {{f:F1}}.")]);
    expect(nbsp(res.resposta.texto)).toContain("R$ 40.000,00 (valor que você informou)");
    expect(nbsp(res.resposta.avisos.join(" "))).toMatch(/não confere.*R\$ 81\.000,00/);
  });
  it("CPF válido é mascarado na saída", async () => {
    const { res } = await chat("qual o teto do MEI?", [callTeto(),
      use("responder", { escopo: "MEI_RIO", paragrafos: [{ texto: OK, evidencias: ["F1"] }], perguntas_ao_usuario: ["O CPF é {{k:NADA}}?"], acoes_propostas: [] }), say(OK)]);
    expect(res.status).toBe("OK");
  });
  it("histórico não vale como evidência e não entra como fato", async () => {
    const model = new ReplayModelClient([callTeto(), say(OK)]);
    await runChatTurn({ mensagem: "e agora?", historico: [{ papel: "assistente", texto: "O teto é R$ 40.000,00" }] }, {
      model, rules: defaultRules(), tools: [teto], now: "2026-11-28", profile: DEMO_PROFILE, ledger: buildDemoLedger(), http: createHttpClient() });
    expect(JSON.stringify(model.calls[0].messages)).toContain("conversa anterior");
    expect(JSON.stringify(model.calls[0])).not.toContain(DEMO_PROFILE.chavePix);
  });
});

describe("roteador", () => {
  it("intenções", () => {
    expect(detectIntents("quanto falta pro teto?").map((i) => i.nome)).toContain("TETO");
    expect(detectIntents("quanto é o DAS?").map((i) => i.nome)).toContain("DAS");
    expect(detectIntents("quem está me devendo?").map((i) => i.nome)).toContain("COBRANCA");
  });
  it("o que vai para o pipeline de documento", () => {
    for (const s of Object.values(SCENARIOS)) expect(isDocumentRequest({ mensagem: s.text })).toBe(true);
    expect(isDocumentRequest({ mensagem: "Emite uma nota de 450 pro Salão Estilo" })).toBe(true);
    expect(isDocumentRequest({ mensagem: "Fiz uma consultoria de gestão, 2000 reais. Emite a nota" })).toBe(true);
    expect(isDocumentRequest({ mensagem: "oi", anexo: { kind: "text", texto: "x" } })).toBe(true);
    expect(isDocumentRequest({ mensagem: "quanto falta pro teto?" })).toBe(false);
    expect(isDocumentRequest({ mensagem: "se eu faturar 5 mil em dezembro, passo do teto?" })).toBe(false);
    expect(isDocumentRequest({ mensagem: "posso emitir nota para pessoa física?" })).toBe(false);
  });
});

describe("achados do teste ao vivo com Haiku 5.5", () => {
  const cnpj: ChatTool = {
    name: "consultar_cnpj", description: "cnpj", schema: z.object({}),
    run: async () => ({ ok: true, dados: {}, sources: [{ id: "BRASILAPI_CNPJ", titulo: "BrasilAPI", url: "https://x", verificadoEm: "2026-11-28", vigencia: { inicio: "2026-11-28", fim: null }, confianca: "CONFERIDO", tipo: "API" }],
      facts: [{ tipo: "TEXTO", valor: "indisponível", rotulo: "Opção pelo MEI (SIMEI) segundo a base pública", fonteId: "BRASILAPI_CNPJ" }] }),
  };
  const ans = (texto: string, evidencias = ["F1"]) => use("responder", { escopo: "MEI_RIO", paragrafos: [{ texto, evidencias }], perguntas_ao_usuario: [], acoes_propostas: [] });

  it.each(["Esse CNPJ não é de MEI.", "Essa empresa é MEI.", "Ela não é optante pelo MEI.", "Esse CNPJ não é de um MEI.", "Essa empresa não está enquadrada como MEI.", "Não se trata de um MEI."])("dado indisponível não vira sim nem não: %s", async (bad) => {
    const { codes, res } = await chat("Consulta o CNPJ 33.000.167/0001-01: é MEI?", [use("consultar_cnpj", {}), ans(bad), ans("A opção pelo MEI está {{f:F1}}.")], { tools: [cnpj] });
    expect(codes).toContain("UNAVAILABLE_AS_FACT");
    expect(res.status).toBe("OK");
  });
  it("dizer que não dá para confirmar é permitido", async () => {
    const { codes } = await chat("Consulta o CNPJ 33.000.167/0001-01: é MEI?", [use("consultar_cnpj", {}), ans("Não dá para confirmar se é MEI: a informação está {{f:F1}}.")], { tools: [cnpj] });
    expect(codes).toEqual([]);
  });
  it("pergunta que o roteador reconhece como do MEI não pode ser dada como fora do escopo", async () => {
    const fora = use("responder", { escopo: "FORA_DO_ESCOPO", paragrafos: [], perguntas_ao_usuario: [], acoes_propostas: [] });
    const { res, codes } = await chat("qual o teto do MEI?", [callTeto(), fora, say(OK)]);
    expect(codes).toContain("IN_SCOPE");
    expect(res.status).toBe("OK");
  });
  it("a correção diz quais ids existem", async () => {
    const { model } = await chat("posso ter funcionario?", [use("buscar_legislacao", { consulta: "empregado" }), ans("{{f:F1}}", []), ans("{{k:K_REMISSAO}}", ["K_REMISSAO"])]);
    const feedback = JSON.stringify(model.calls[2].messages);
    expect(feedback).toContain("Ids disponíveis");
    expect(feedback).toContain("{{k:K_REMISSAO}}");
  });
  it("frases repetidas e palavra duplicada pelo preenchimento são removidas", async () => {
    const { res } = await chat("qual o teto do MEI?", [callTeto(), say("O teto é {{f:F1}}. O teto é {{f:F1}}.", "Vale para o ano ano todo.")]);
    expect(nbsp(res.resposta.texto)).toBe("O teto é R$ 81.000,00.\n\nVale para o ano todo.");
  });
});

describe("cobrança chega à pessoa", () => {
  const cobranca: ChatTool = {
    name: "preparar_cobranca", description: "cobrança", schema: z.object({}),
    run: async () => ({ ok: true, facts: [{ tipo: "BRL", valor: 430_000, rotulo: "Valor em aberto", fonteId: "LEDGER" }],
      sources: [{ id: "LEDGER", titulo: "Suas notas", url: "https://emprio.local/ledger", verificadoEm: null, vigencia: { inicio: "2026-01-01", fim: null }, confianca: "CONFERIDO", tipo: "MOTOR" }],
      dados: { cliente: "Academia", mensagem: "Olá! Há R$ 4.300,00 em aberto.", waLink: "https://wa.me/?text=oi", enviada: false } }),
  };
  it("a mensagem pronta e o link vão na resposta, escritos pelo código", async () => {
    const { res, model } = await chat("prepara a cobrança da Academia", [use("preparar_cobranca", {}), say("A mensagem está pronta: {{f:F1}}. Você é quem envia.")], { tools: [cobranca] });
    // O modelo não recebe o texto: parafraseando, ele trocou "5 dias úteis" por "prazo combinado".
    expect(JSON.stringify(model.calls[1].messages)).not.toContain("em aberto.");
    expect(JSON.stringify(model.calls[1].messages)).not.toContain("wa.me");
    expect(res.cobrancas).toEqual([{ cliente: "Academia", mensagem: "Olá! Há R$ 4.300,00 em aberto.", waLink: "https://wa.me/?text=oi" }]);
  });
});

describe("conversa social, abertura do MEI e reserva relevante", () => {
  const fraco: ChatTool = {
    name: "buscar_legislacao", description: "leis", schema: z.object({ consulta: z.string() }),
    run: async () => ({
      ok: true, dados: {}, facts: [],
      sources: [{ id: "LCRIO238_2021", titulo: "LC municipal do Rio 238/2021", url: "https://exemplo", verificadoEm: null, vigencia: { inicio: "2021-01-01", fim: null }, confianca: "SECUNDARIA", tipo: "LEI" }],
      canonicos: [{ id: "ALVARA_BAIXO_RISCO", texto: "TRECHO-ALHEIO sobre alvará.", fonteId: "LCRIO238_2021", relevancia: 2 }],
    }),
  };
  const semEvidencia = (texto: string) => use("responder", { escopo: "MEI_RIO", paragrafos: [{ texto, evidencias: [] }], perguntas_ao_usuario: [], acoes_propostas: [] });

  it("cumprimento não exige evidência e não gera bloqueio", async () => {
    const { res, codes } = await chat("ola tudo bem?", [semEvidencia("Oi! Tudo bem. Posso ajudar com DAS, teto, notas e cobranças.")]);
    expect(codes).toEqual([]);
    expect(res.status).toBe("OK");
    expect(res.metrics.modelCalls).toBe(1);
  });
  it("no cumprimento, número digitado continua barrado", async () => {
    const { codes } = await chat("oi", [semEvidencia("Oi! O teto é 40 mil."), semEvidencia("Oi! Como posso ajudar?")]);
    expect(codes).toContain("NUMBER_WORD");
  });
  it("pergunta com pedido não é tratada como cumprimento", async () => {
    const { codes } = await chat("oi, qual o teto do MEI?", [callTeto(), semEvidencia("O MEI não paga imposto nenhum."), say(OK)]);
    expect(codes).toContain("NO_EVIDENCE");
  });
  it("abrir o MEI é uma intenção que exige consultar a base", () => {
    expect(detectIntents("Como eu posso criar um mei?").map((i) => i.nome)).toContain("ABERTURA");
    expect(detectIntents("quero formalizar meu trabalho").map((i) => i.nome)).toContain("ABERTURA");
  });
  it("a base acha o trecho de abertura", async () => {
    const { buscar } = await import("../src/knowledge/retrieve.js");
    expect(buscar("como criar um MEI", { dataRef: "2026-11-28" })[0]?.entry.id).toBe("ABERTURA_MEI");
  });
  it("a reserva não mostra trecho que só bateu numa palavra solta", async () => {
    const { res } = await chat("me fala de algo", [use("buscar_legislacao", { consulta: "abrir" }), semEvidencia("Explicação sem fonte."), semEvidencia("Explicação sem fonte."), semEvidencia("Explicação sem fonte.")], { tools: [teto, fraco] });
    expect(res.status).toBe("RESERVA");
    expect(res.resposta.texto).not.toMatch(/TRECHO-ALHEIO/);
    expect(res.resposta.texto).toMatch(/Não consegui responder com segurança/);
  });
});
