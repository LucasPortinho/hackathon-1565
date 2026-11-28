import { describe, expect, it } from "vitest";
import { KB, KB_SOURCES, TEMAS_KB } from "../src/knowledge/kb.js";
import { buscar, fontesDosTrechos, vigente } from "../src/knowledge/retrieve.js";
import { COMPARATIVO_MEI } from "../src/data/legislacao.js";
import { regrasDaEsfera } from "../src/data/legislacao-rio.js";
import { buildPlanoDas, AVISO_LC238_PLANO_DAS } from "../src/engines/legal.js";
import { DEMO_PROFILE } from "../src/defaults/demo.js";
import { PARAM_DEFAULTS } from "../src/defaults/parameters.js";

describe("base de conhecimento", () => {
  it("25 a 40 trechos, ids únicos, fontes existentes, temas válidos, textos curtos", () => {
    expect(KB.length).toBeGreaterThanOrEqual(25);
    expect(KB.length).toBeLessThanOrEqual(40);
    expect(new Set(KB.map((e) => e.id)).size).toBe(KB.length);
    for (const e of KB) {
      expect(e.fontes.length).toBeGreaterThan(0);
      for (const f of e.fontes) expect(KB_SOURCES[f], `${e.id}: ${f}`).toBeDefined();
      expect(TEMAS_KB).toContain(e.tema);
      expect((e.canonico ?? e.texto).length).toBeLessThanOrEqual(320);
      expect(e.palavras.length).toBeGreaterThan(2);
      if (e.vigenciaFim) expect(e.vigenciaInicio < e.vigenciaFim).toBe(true);
    }
  });
  it("remissão do INSS da LC 238 é CONTROVERSO, sem devolução, e não inclui ICMS/ISS", () => {
    const r = KB.find((e) => e.id === "DIVIDAS_REMISSAO")!;
    expect(r.confianca).toBe("CONTROVERSO");
    expect(KB_SOURCES.LC238_REMISSAO.confianca).toBe("CONTROVERSO");
    expect(KB.find((e) => e.id === "DIVIDAS_REMISSAO_PEDIDO")!.texto).toMatch(/devolu/);
    expect(KB.find((e) => e.id === "DIVIDAS_ICMS_ISS")!.texto).toMatch(/ICMS e o ISS .* continuam devidos/);
  });
  it("data/legislacao não afirma mais a remissão como fato", () => {
    const item = COMPARATIVO_MEI.find((i) => i.tema.startsWith("Dívidas"))!;
    expect(item.depois).toMatch(/controverso/i);
    expect(item.depois).not.toMatch(/^Remissão integral/);
    expect(regrasDaEsfera("DIVIDAS", "FEDERAL")[0].confianca).toBe("CONTROVERSO");
  });
  it("alertas de 80/95% são do produto, não da lei", () => {
    const a = KB.find((e) => e.id === "ALERTAS_80_95")!;
    expect(a.texto).toMatch(/não estão na lei/);
    expect(KB_SOURCES[a.fontes[0]].tipo).toBe("MOTOR");
  });
});

describe("recuperação", () => {
  it("vigência: inicio <= data < fim", () => {
    expect(vigente({ vigenciaInicio: "2026-01-01", vigenciaFim: "2027-01-01" }, "2026-12-31")).toBe(true);
    expect(vigente({ vigenciaInicio: "2026-01-01", vigenciaFim: "2027-01-01" }, "2027-01-01")).toBe(false);
  });
  it("teto: 2026 traz TETO_2026, 2027 traz TETO_2027 e nunca o outro", () => {
    const a = buscar("qual o teto de faturamento?", { dataRef: "2026-11-28" }).map((t) => t.entry.id);
    expect(a).toContain("TETO_2026");
    expect(a).not.toContain("TETO_2027");
    const b = buscar("qual o teto de faturamento?", { dataRef: "2027-03-01" }).map((t) => t.entry.id);
    expect(b[0]).toBe("TETO_2027");
    expect(b).not.toContain("TETO_2026");
    const c = buscar("limite de faturamento", { dataRef: "2028-06-01", tema: "TETO" }).map((t) => t.entry.id);
    expect(c[0]).toBe("TETO_2028");
  });
  it("determinístico, respeita limite e tema", () => {
    const q = "posso emitir nota carioca?";
    expect(buscar(q, { dataRef: "2026-11-28" })).toEqual(buscar(q, { dataRef: "2026-11-28" }));
    expect(buscar(q, { dataRef: "2026-11-28" })[0].entry.id).toBe("NOTA_CARIOCA");
    expect(buscar("dívida atrasada perdão", { dataRef: "2026-11-28", limite: 2 })).toHaveLength(2);
    expect(buscar("xyzzy", { dataRef: "2026-11-28" })).toEqual([]);
  });
  it("básicos: vencimento do DAS, DASN e excesso de 20%", () => {
    expect(buscar("quando vence o DAS?", { dataRef: "2026-11-28" })[0].entry.id).toBe("DAS_VENCIMENTO");
    expect(buscar("prazo da declaração anual DASN", { dataRef: "2026-11-28" })[0].entry.id).toBe("DASN_SIMEI");
    const ids = buscar("e se eu ultrapassar o teto?", { dataRef: "2026-11-28", tema: "DESENQUADRAMENTO" }).map((t) => t.entry.id);
    expect(ids).toEqual(expect.arrayContaining(["DESENQ_ATE_20", "DESENQ_ACIMA_20"]));
  });
  it("fonte é rebaixada quando o trecho é menos confiável que ela", () => {
    const desenq = KB.find((e) => e.id === "DESENQ_ATE_20")!;
    const [lc123] = fontesDosTrechos([desenq]);
    expect(lc123).toMatchObject({ id: "LC123", confianca: "SECUNDARIA", verificadoEm: null });
    expect(KB_SOURCES.LC123.confianca).toBe("CONFERIDO");
  });
});

describe("plano de DAS com aviso da LC 238", () => {
  it("aviso em passos e no texto copiável, valores inalterados", () => {
    const { plano, textoCopiavel } = buildPlanoDas({ competencias: ["2026-08", "2026-09"], profile: DEMO_PROFILE, now: "2026-11-28", params: PARAM_DEFAULTS });
    expect(plano.passos).toContain(AVISO_LC238_PLANO_DAS);
    expect(textoCopiavel).toContain(AVISO_LC238_PLANO_DAS);
    expect(AVISO_LC238_PLANO_DAS).toMatch(/contador/);
    expect(AVISO_LC238_PLANO_DAS).toMatch(/ICMS e o ISS/);
    expect(plano.valorOriginal).toBe(2 * 8605);
  });
});
