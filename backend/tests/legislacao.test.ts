import { describe, expect, it } from "vitest";
import { COMPARATIVO_MEI, parcelaFixaDas, receitaConsideradaNano, regrasMeiPorAno } from "../src/data/legislacao.js";
import { PARAM_DEFAULTS } from "../src/defaults/parameters.js";
const { tetoMeiAnual: TETO_MEI_ANUAL, tetoMeiMensalProporcional: TETO_MEI_MENSAL_PROPORCIONAL } = PARAM_DEFAULTS;

describe("legislação do MEI por ano (LC 123 x LC 214 x LC 238)", () => {
  it("2026 continua com as regras atuais e bate com defaults/parameters", () => {
    const r = regrasMeiPorAno(2026);
    expect(r).toMatchObject({ regime: "ATUAL", tetoAnual: TETO_MEI_ANUAL, tetoMensalInicioAtividade: TETO_MEI_MENSAL_PROPORCIONAL, maxEmpregados: 1 });
    expect(r.parcelas).toMatchObject({ icms: 100, iss: 500, cbs: 0, ibs: 0 });
  });
  it("teto: R$ 110 mil em 2027 e R$ 140 mil a partir de 2028 (LC 238)", () => {
    expect(regrasMeiPorAno(2027).tetoAnual).toBe(11_000_000);
    expect(regrasMeiPorAno(2027).tetoMensalInicioAtividade).toBe(916_667);
    expect(regrasMeiPorAno(2028).tetoAnual).toBe(14_000_000);
    expect(regrasMeiPorAno(2035).tetoMensalInicioAtividade).toBe(1_166_667);
  });
  it("2 empregados a partir de 2027", () => {
    expect(regrasMeiPorAno(2027).maxEmpregados).toBe(2);
  });
  it("nanoempreendedor = 50% do teto do ano; app conta 25% do bruto", () => {
    expect([2026, 2027, 2028].map((a) => regrasMeiPorAno(a).limiteNanoempreendedor)).toEqual([4_050_000, 5_500_000, 7_000_000]);
    expect(receitaConsideradaNano(20_000_000, true)).toBe(5_000_000);
    expect(receitaConsideradaNano(20_000_000, false)).toBe(20_000_000);
  });
  it("Anexo VII: parcelas fixas somam R$ 7,00 em 2027 e R$ 3,00 em 2033", () => {
    const total = (a: number) => { const p = regrasMeiPorAno(a).parcelas; return Math.round(p.icms + p.iss + p.cbs + p.ibs); };
    expect([2027, 2029, 2030, 2031, 2032, 2033].map(total)).toEqual([700, 660, 620, 580, 540, 300]);
    expect(regrasMeiPorAno(2040).regime).toBe("NOVO");
  });
  it("parcela fixa por atividade: serviços pagam R$ 6 em 2027 e R$ 3 em 2033", () => {
    expect([parcelaFixaDas(2026, "SERVICOS"), parcelaFixaDas(2027, "SERVICOS"), parcelaFixaDas(2033, "SERVICOS")]).toEqual([500, 600, 300]);
    expect(parcelaFixaDas(2027, "COMERCIO_INDUSTRIA")).toBe(200);
  });
  it("todo item do comparativo cita ao menos uma norma com URL do Planalto", () => {
    for (const item of COMPARATIVO_MEI) {
      expect(item.fontes.length).toBeGreaterThan(0);
      for (const f of item.fontes) expect(f.url).toMatch(/^https:\/\/www\.planalto\.gov\.br\//);
    }
  });
});
