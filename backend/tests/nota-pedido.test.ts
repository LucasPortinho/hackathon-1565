// Pedido de nota digitado ("Emite uma nota de 620 pro Condomínio Mar Azul…"): vira espelho conferido, não "revisão humana".
// Cobre as duas falhas vistas ao vivo: o modelo parava depois da extração e a confiança baixa de um texto travava o registro.
import { describe, expect, it } from "vitest";
import type { AnthropicMessageLike } from "../src/agent/model.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { runAgent } from "../src/agent/graph.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { initialRunState, leituraIncerta, proximaEtapa, valoresNoTexto } from "../src/harness/index.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { NOW, fakeClock } from "./helpers.js";

const PEDIDO = "Emite uma nota de 620 pro Condomínio Mar Azul, troca do quadro de luz";

let n = 0;
const toolUse = (name: string, input: unknown, texto?: string): AnthropicMessageLike => ({
  content: [...(texto ? [{ type: "text", text: texto }] : []), { type: "tool_use", id: `tu_p${++n}`, name, input }],
  stop_reason: "tool_use", usage: { input_tokens: 0, output_tokens: 0 },
} as AnthropicMessageLike);
const soTexto = (text: string): AnthropicMessageLike => ({
  content: [{ type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 0, output_tokens: 0 },
} as AnthropicMessageLike);

// O que o modelo devolveu ao vivo: sem CNPJ e sem número de nota, e por isso confiança 0,5.
const EXTRACT = {
  caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "Condomínio Mar Azul", contraparte_doc: null,
  descricao_fatos: "Troca do quadro de luz.", bairro_rj: null, itens: [], valor_total: 620, data_documento: null,
  numero_auto_ou_guia: null, tributo_cobrado: null, competencias: null, base_calculo: null, aliquota: null,
  data_ciencia: null, data_vencimento: null, confianca_leitura: 0.5, documento_tipo: "MENSAGEM_DO_USUARIO",
};
const AUDIT = { cnae_sugerido: "4321-5/00", descricao_atividade: "Troca de quadro de distribuição elétrica", notificacao_tipo: null, argumento_fatos: null };
const SYNC = { acao: "REGISTRAR_RECEITA", valor_total: 620, contraparte_nome: "Condomínio Mar Azul", contraparte_doc: null, vencimento_dias: 7 };

const run = (responses: AnthropicMessageLike[]) => runAgent(
  { input: { kind: "text", text: PEDIDO }, profile: DEMO_PROFILE, ledger: buildDemoLedger(), now: NOW },
  { rules: defaultRules(), model: new ReplayModelClient(responses), now: NOW, runId: `r_pedido${++n}`, clock: fakeClock() },
);

describe("valores escritos no texto", () => {
  it("lê inteiro, centavos, milhar e 'mil'", () => {
    const v = valoresNoTexto("nota de 620 · total R$ 1.150,00 · 620.50 · uns 2 mil");
    for (const c of [62000, 115000, 62050, 200000]) expect(v.has(c)).toBe(true);
    expect(v.has(65000)).toBe(false);
  });
});

describe("leitura incerta (CA-DOC-3)", () => {
  const texto = { inputKind: "text" as const, rawInputText: PEDIDO };
  it("texto com o valor escrito: confiança baixa não trava", () => {
    expect(leituraIncerta({ confiancaLeitura: 0.5, valorTotal: 62000 }, texto)).toBe(false);
  });
  it("texto sem o valor extraído: continua incerta", () => {
    expect(leituraIncerta({ confiancaLeitura: 0.5, valorTotal: 65000 }, texto)).toBe(true);
  });
  it("foto ou PDF: vale a confiança, mesmo com o valor na legenda", () => {
    expect(leituraIncerta({ confiancaLeitura: 0.5, valorTotal: 62000 }, { inputKind: "image", rawInputText: PEDIDO })).toBe(true);
    expect(leituraIncerta({ confiancaLeitura: 0.5, valorTotal: 62000 }, { inputKind: "pdf", rawInputText: PEDIDO })).toBe(true);
  });
  it("confiança alta: não é incerta", () => {
    expect(leituraIncerta({ confiancaLeitura: 0.9, valorTotal: 62000 }, { inputKind: "image", rawInputText: "" })).toBe(false);
  });
});

describe("pedido de nota digitado", () => {
  it("modelo para depois da extração: o código lembra a próxima etapa e sai o espelho", async () => {
    const r = await run([
      toolUse("classify_and_extract_document", EXTRACT),
      soTexto("Extraí a receita de R$ 620,00. Como é uma nota, não há auditoria."),
      toolUse("audit_rio_fiscal_compliance", AUDIT),
      toolUse("sync_crm_and_treasury", SYNC),
    ]);
    expect(r.status).toBe("COMPLETED");
    expect(r.deliverable?.kind).toBe("ESPELHO_NFSE");
    expect(r.ledgerDelta?.addNotas[0].valor).toBe(62000);
    expect(r.trace.filter((e) => e.type === "FLOW_REMINDER")).toHaveLength(1);
  });

  it("lembra uma vez só: se o modelo parar de novo, vai para revisão", async () => {
    const r = await run([
      toolUse("classify_and_extract_document", EXTRACT),
      soTexto("Pronto."),
      soTexto("Pronto de novo."),
    ]);
    expect(r.status).toBe("NEEDS_REVIEW");
    expect(r.ledgerDelta).toBeNull();
    expect(r.trace.filter((e) => e.type === "FLOW_REMINDER")).toHaveLength(1);
  });

  it("fluxo completo sem lembrete não ganha lembrete", async () => {
    const r = await run([toolUse("classify_and_extract_document", EXTRACT), toolUse("audit_rio_fiscal_compliance", AUDIT), toolUse("sync_crm_and_treasury", SYNC)]);
    expect(r.status).toBe("COMPLETED");
    expect(r.trace.some((e) => e.type === "FLOW_REMINDER")).toBe(false);
  });
});

describe("próxima etapa", () => {
  it("sem extração ou com parada obrigatória: nada a lembrar", () => {
    expect(proximaEtapa(initialRunState())).toBeNull();
    expect(proximaEtapa({ ...initialRunState(), hardStop: { message: "x" } } as never)).toBeNull();
  });
});
