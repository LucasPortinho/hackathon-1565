import { describe, expect, it } from "vitest";
import { ReplayModelClient } from "./fixtures/model.js";
import { runAgent } from "../src/agent/graph.js";
import { requestFor, runReplayScenario, NOW, fakeClock, chaosFor } from "./helpers.js";
import { buildDemoLedger, DEMO_PROFILE as SEED_PROFILE } from "../src/defaults/demo.js";
import { buildReplays } from "./fixtures/replays.js";
import { defaultRules } from "../src/rules/from-defaults.js";

const toolUse = (name: string, input: unknown, id = "tu") => ({
  content: [{ type: "tool_use" as const, id, name, input }],
  stop_reason: "tool_use",
});

describe("loop agêntico com roteiro (FLOW-01 / TEST-PLAN §7)", () => {
  it("T-D-001: Caso 1 → ESPELHO, teto 79,01% → 80,43%, 1 bloqueio e 1 autocorreção, chaos transparente", async () => {
    const r = await runReplayScenario("CASO_1_SOMA_AUTOCORRECAO");
    expect(r.status).toBe("COMPLETED");
    expect(r.deliverable?.kind).toBe("ESPELHO_NFSE");
    if (r.deliverable?.kind === "ESPELHO_NFSE") {
      expect(r.deliverable.espelho.valorServico).toBe(115000);
      expect(r.deliverable.espelho.issDestacado).toBe(0);
      expect(r.deliverable.espelho.observacoes[0]).toMatch(/SIMEI/);
    }
    expect(r.ledgerDelta?.limitBefore.pctBps).toBe(7901);
    expect(r.ledgerDelta?.limitAfter.pctBps).toBe(8043);
    expect(r.metrics.modelCalls).toBe(4);
    expect(r.metrics.blocks).toBe(1);
    expect(r.metrics.selfCorrections).toBe(1);
    const types = r.trace.map((e) => e.type);
    expect(types.slice(0, 3)).toEqual(["TOOL_CALL", "FAULT_INJECTED", "HARNESS_BLOCK"]);
    expect(r.trace.find((e) => e.type === "HARNESS_BLOCK")?.guard).toBe("MathIntegrityGuard");
    expect(r.trace.every((e, i) => e.seq === i)).toBe(true);
  });

  it("T-D-002: Caso 2 → PETICAO, prazo 12 dias, sem ledgerDelta, citação bloqueada e corrigida", async () => {
    const r = await runReplayScenario("CASO_2_DEFESA_ISS");
    expect(r.status).toBe("COMPLETED");
    expect(r.deliverable?.kind).toBe("PETICAO_ADMINISTRATIVA");
    if (r.deliverable?.kind === "PETICAO_ADMINISTRATIVA") {
      expect(r.deliverable.peticao.prazo).toEqual({ dataCiencia: "2026-11-10", dataLimite: "2026-12-10", diasRestantes: 12 });
      expect(r.deliverable.peticao.valorContestado).toBe(110400);
      expect(r.deliverable.peticao.doDireito).toHaveLength(6);
      expect(r.deliverable.peticao.dosPedidos).toHaveLength(4);
      expect(r.deliverable.textoCopiavel).not.toMatch(/LC 123\/2006 \(sic\)/);
    }
    expect(r.ledgerDelta).toBeNull();
    expect(r.metrics.modelCalls).toBe(3);
    expect(r.metrics.selfCorrections).toBe(1);
    expect(r.trace.find((e) => e.type === "HARNESS_BLOCK")?.guard).toBe("LegalCitationGuard");
  });

  it("T-D-003/T-D-004: Caso 3 → HARD_STOP, alerta, impacto 9753 no seed e 9895 depois do Caso 1", async () => {
    const r = await runReplayScenario("CASO_3_VEDADA_TETO");
    expect(r.status).toBe("HARD_STOP");
    expect(r.ledgerDelta).toBeNull();
    expect(r.metrics.modelCalls).toBe(1); // bloqueia já na leitura
    expect(r.trace.find((e) => e.type === "HARD_STOP")?.guard).toBe("MeiLegalBoundaryGuard");
    if (r.deliverable?.kind === "ALERTA_VEDACAO") {
      expect(r.deliverable.alerta.impactoTeto?.pctBps).toBe(9753);
      expect(r.deliverable.alerta.termosDetectados).toEqual(expect.arrayContaining(["engenharia", "laudo tecnico", "ART"]));
    } else {
      throw new Error("esperava ALERTA_VEDACAO");
    }
  });

  it("T-A-002: 3 extrações sem desconto → NEEDS_REVIEW em 3 chamadas", async () => {
    const bad = { caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "X", contraparte_doc: null, descricao_fatos: "x", bairro_rj: null,
      itens: [{ descricao: "a", quantidade: 1, valor_unitario: 1200, valor_total_item: 1200 }], valor_total: 1150,
      data_documento: null, numero_auto_ou_guia: null, tributo_cobrado: null, competencias: null, base_calculo: null,
      aliquota: null, data_ciencia: null, data_vencimento: null, confianca_leitura: 0.9 };
    const model = new ReplayModelClient([1, 2, 3].map((i) => toolUse("classify_and_extract_document", bad, `t${i}`)) as never);
    const r = await runAgent(requestFor("CASO_1_SOMA_AUTOCORRECAO", { faultInjection: null }),
      { rules: defaultRules(), model, now: NOW, runId: "r_t2", clock: fakeClock() });
    expect(r.status).toBe("NEEDS_REVIEW");
    expect(r.metrics.modelCalls).toBe(3);
    expect(r.deliverable).toBeNull();
  });

  it("T-A-001: extração errada → BLOCKED → extração corrigida → COMPLETED", async () => {
    const r = await runReplayScenario("CASO_1_SOMA_AUTOCORRECAO", buildReplays().CASO_1_SOMA_AUTOCORRECAO);
    expect(r.status).toBe("COMPLETED");
  });

  it("T-A-006: sem auditoria → NEEDS_REVIEW no MAX_STEPS (5 chamadas)", async () => {
    const good = { caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "X", contraparte_doc: null, descricao_fatos: "x", bairro_rj: null,
      itens: [], valor_total: 100, data_documento: null, numero_auto_ou_guia: null, tributo_cobrado: null, competencias: null,
      base_calculo: null, aliquota: null, data_ciencia: null, data_vencimento: null, confianca_leitura: 0.9 };
    const model = new ReplayModelClient([1, 2, 3, 4, 5, 6].map((i) => toolUse("classify_and_extract_document", good, `t${i}`)) as never);
    const r = await runAgent(requestFor("CASO_1_SOMA_AUTOCORRECAO", { faultInjection: null }),
      { rules: defaultRules(), model, now: NOW, runId: "r_t6", clock: fakeClock() });
    expect(r.status).toBe("NEEDS_REVIEW");
    expect(r.metrics.modelCalls).toBe(5);
  });

  it("T-R-001: roteiro esgotado → ERROR com REPLAY_EXHAUSTED", async () => {
    const r = await runReplayScenario("CASO_2_DEFESA_ISS", buildReplays().CASO_2_DEFESA_ISS.slice(0, 1));
    expect(r.status).toBe("ERROR");
    expect(r.errorMessage).toContain("REPLAY_EXHAUSTED");
  });

  it("T-A-007: step 1 força a extração; depois tool_choice auto; sem parâmetros de amostragem", async () => {
    const model = new ReplayModelClient(buildReplays().CASO_1_SOMA_AUTOCORRECAO);
    await runAgent(requestFor("CASO_1_SOMA_AUTOCORRECAO"), { rules: defaultRules(), model, now: NOW, runId: "r_t7", clock: fakeClock() });
    expect(model.calls[0]).toMatchObject({ tool_choice: { type: "tool", name: "classify_and_extract_document" } });
    // A API na versão 2026-10-21 responde 400 a qualquer um destes.
    for (const call of model.calls) for (const k of ["temperature", "top_p", "top_k"]) expect(call).not.toHaveProperty(k);
    expect(model.calls[1]).toMatchObject({ tool_choice: { type: "auto" } });
    expect(model.calls[0].model).toBe("claude-haiku-5-5");
    // Haiku 5.5 raciocina por padrão: esforço baixo e folga no max_tokens.
    expect(model.calls[0]).toMatchObject({ output_config: { effort: "low" }, max_tokens: 4000 });
  });

  it("T-A-004: o chaos não vaza para a 2ª extração e reescreve o histórico", async () => {
    const model = new ReplayModelClient(buildReplays().CASO_1_SOMA_AUTOCORRECAO);
    await runAgent(requestFor("CASO_1_SOMA_AUTOCORRECAO"), { rules: defaultRules(), model, now: NOW, runId: "r_t4", clock: fakeClock(), ...chaosFor("CASO_1_SOMA_AUTOCORRECAO") });
    const hist = model.calls[1].messages as { role: string; content: unknown }[];
    const assistant = hist.find((m) => m.role === "assistant") as { content: { type: string; input: { itens: { valor_total_item: number }[] } }[] };
    expect(assistant.content[0].input.itens[0].valor_total_item).toBe(700);
  });

  it("ledger é usado só para o teto; seed carrega 12 notas", () => {
    expect(buildDemoLedger().notas).toHaveLength(12);
    expect(SEED_PROFILE.cnpj).toHaveLength(14);
  });
});
