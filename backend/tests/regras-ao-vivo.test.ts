// Falhas que só apareceram com o Haiku real: o Harness não pode depender de o modelo seguir o roteiro.
import { describe, expect, it } from "vitest";
import type { AnthropicMessageLike } from "../src/agent/model.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { runAgent } from "../src/agent/graph.js";
import { buildReplays } from "./fixtures/replays.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { SCENARIOS } from "./fixtures/scenarios.js";
import { NOW, fakeClock, requestFor, runReplayScenario } from "./helpers.js";

const extract = (over: Record<string, unknown> = {}) => ({
  caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "Empresa X", contraparte_doc: null, descricao_fatos: "Serviço prestado.",
  bairro_rj: null, itens: [], valor_total: 2000, data_documento: null, numero_auto_ou_guia: null, tributo_cobrado: null,
  competencias: null, base_calculo: null, aliquota: null, data_ciencia: null, data_vencimento: null, confianca_leitura: 0.9, ...over,
});
const turn = (name: string, input: unknown, id = "t1"): AnthropicMessageLike => ({ content: [{ type: "tool_use", id, name, input }], stop_reason: "tool_use" });
const talk = (text: string): AnthropicMessageLike => ({ content: [{ type: "text", text }], stop_reason: "end_turn" });

async function runText(text: string, responses: AnthropicMessageLike[]) {
  const model = new ReplayModelClient(responses);
  const res = await runAgent(requestFor("CASO_1_SOMA_AUTOCORRECAO", { input: { kind: "text", text }, faultInjection: null }),
    { rules: defaultRules(), model, now: NOW, runId: "r_live", clock: fakeClock() });
  return { res, model };
}

describe("atividade vedada é barrada logo após a leitura", () => {
  it("o modelo para e pede dados em vez de auditar: ainda assim é HARD_STOP", async () => {
    const { res, model } = await runText("Fiz uma consultoria de gestão para uma empresa, 2000 reais. Emite a nota",
      [turn("classify_and_extract_document", extract()), talk("Preciso do CNPJ do cliente.")]);
    expect(res.status).toBe("HARD_STOP");
    expect(model.calls).toHaveLength(1);
    expect(res.ledgerDelta).toBeNull();
    expect(res.trace.find((e) => e.type === "HARD_STOP")?.guard).toBe("MeiLegalBoundaryGuard");
    expect(res.deliverable?.kind).toBe("ALERTA_VEDACAO");
    if (res.deliverable?.kind === "ALERTA_VEDACAO") {
      expect(res.deliverable.alerta.termosDetectados).toContain("consultoria");
      expect(res.deliverable.alerta.valorPretendido).toBe(200_000);
      expect(res.deliverable.alerta.alternativas.join(" ")).not.toMatch(/ART|engenheiro/);
    }
  });

  it("o termo só aparece no que o modelo leu (foto sem legenda)", async () => {
    const { res } = await runText("Analise o documento.", [turn("classify_and_extract_document",
      extract({ itens: [{ descricao: "Laudo técnico", quantidade: 1, valor_unitario: 2000, valor_total_item: 2000 }] }))]);
    expect(res.status).toBe("HARD_STOP");
  });

  it("Caso 3 mantém as alternativas de engenharia", async () => {
    const r = await runReplayScenario("CASO_3_VEDADA_TETO");
    expect(r.status).toBe("HARD_STOP");
    expect(r.metrics.modelCalls).toBe(1);
    if (r.deliverable?.kind === "ALERTA_VEDACAO") expect(r.deliverable.alerta.alternativas.join(" ")).toMatch(/engenheiro/);
  });

  it("classificado como despesa, pedido com termo vedado vai para revisão e nada é registrável", async () => {
    const { res } = await runText(SCENARIOS.CASO_3_VEDADA_TETO.text, [
      turn("classify_and_extract_document", extract({ caso: "NOTA_INSUMO_DESPESA", contraparte_nome: "Construtora", valor_total: 15000 })),
      turn("sync_crm_and_treasury", { acao: "REGISTRAR_DESPESA", valor_total: 15000, contraparte_nome: "Construtora", contraparte_doc: null, vencimento_dias: 7 }, "t2"),
    ]);
    expect(res.status).toBe("NEEDS_REVIEW");
    expect(res.deliverable).toBeNull();
    expect(res.ledgerDelta).toBeNull();
    expect(res.errorMessage).toMatch(/vedad/i);
  });
});

describe("fatos da minuta vêm do código, não do modelo", () => {
  async function peticao(argumento: string) {
    const replay = structuredClone(buildReplays().CASO_2_DEFESA_ISS);
    for (const m of replay) for (const b of m.content) {
      if (b.type === "tool_use" && b.name === "audit_rio_fiscal_compliance") (b.input as Record<string, unknown>).argumento_fatos = argumento;
    }
    const r = await runReplayScenario("CASO_2_DEFESA_ISS", replay);
    if (r.deliverable?.kind !== "PETICAO_ADMINISTRATIVA") throw new Error("sem petição: " + r.status);
    return r.deliverable;
  }

  it("o texto do modelo não entra na peça, e o resultado não varia com ele", async () => {
    const a = await peticao("Solicita-se a inclusão desta receita na apuração do ISS.");
    const b = await peticao("FRASE-SENTINELA receita regularmente declarada.");
    expect(a.textoCopiavel).toBe(b.textoCopiavel);
    expect(a.textoCopiavel).not.toMatch(/inclusão desta receita|FRASE-SENTINELA|regularmente declarada/);
  });

  it("os fatos citam o que está na notificação e no perfil, sem afirmar pagamento do DAS", async () => {
    const { peticao: p, textoCopiavel } = await peticao("x");
    for (const t of ["2026/004417", "10/11/2026", "R$ 1.104,00", "R$ 18.400,00", "03/2026 a 08/2026", "01/03/2022"]) expect(p.dosFatos.replace(/\u00a0/g, " ")).toContain(t);
    const proprio = [p.dosFatos, ...p.dosPedidos.filter((x) => !x.startsWith("Subsidiariamente"))].join(" ");
    expect(proprio).not.toMatch(/já recolhid|recolhendo|já pag|foi pago|foram pagos/i);
    expect(p.instrucoesProtocolo.join(" ")).toMatch(/confira .*DAS .*pagos/i);
    expect(textoCopiavel).toContain("indevida");
  });
});

describe("emissão obrigatória só com CNPJ confirmado", () => {
  async function obrigatoria(doc: string | null) {
    const base = extract({ contraparte_doc: doc, valor_total: 300, contraparte_nome: "Mariana Costa", descricao_fatos: "Troca de tomadas." });
    const { res } = await runText("Troquei 3 tomadas para a Mariana Costa, ficou 300 reais", [
      turn("classify_and_extract_document", base),
      turn("audit_rio_fiscal_compliance", { cnae_sugerido: "4321-5/00", descricao_atividade: "Instalação elétrica", notificacao_tipo: null, argumento_fatos: null }, "t2"),
      turn("sync_crm_and_treasury", { acao: "REGISTRAR_RECEITA", valor_total: 300, contraparte_nome: "Mariana Costa", contraparte_doc: doc, vencimento_dias: 7 }, "t3"),
    ]);
    if (res.deliverable?.kind !== "ESPELHO_NFSE") throw new Error("sem espelho: " + res.status);
    return res.deliverable.espelho.emissaoObrigatoria;
  }
  it("sem documento → false", async () => expect(await obrigatoria(null)).toBe(false));
  it("CPF → false", async () => expect(await obrigatoria("318.475.926-19")).toBe(false));
  it("CNPJ → true", async () => expect(await obrigatoria("37.291.584/0001-01")).toBe(true));
});
