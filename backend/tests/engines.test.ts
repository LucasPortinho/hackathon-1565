import { describe, expect, it } from "vitest";
import { aporteSugerido, computeAnnualRevenue, computeLimitStatus, dasMensal, simulateSelic } from "../src/engines/treasury.js";
import { buildDemoLedger, DEMO_PROFILE as SEED_PROFILE } from "../src/defaults/demo.js";
import { PARAM_DEFAULTS as P } from "../src/defaults/parameters.js";
import { NOW } from "./helpers.js";

describe("tesouraria (FLOW-03)", () => {
  const seedAcumulado = computeAnnualRevenue(buildDemoLedger(), 2026);
  it("seed soma R$ 64.000,00", () => expect(seedAcumulado).toBe(6_400_000));
  // T-F-001 da spec diz projecaoLevel "OK", mas 6.981.818 é 86,2% do teto e a regra de faixas (§5.2) dá ATENCAO.
  // Mantemos a fórmula; a divergência está registrada para revisão da spec.
  it("T-F-001: seed em 79,01% OK; projeção 6981818 (faixa ATENCAO pela regra §5.2)", () => {
    const s = computeLimitStatus({ acumulado: seedAcumulado, ano: 2026, dataAbertura: SEED_PROFILE.dataAbertura, now: NOW, params: P });
    expect(s).toMatchObject({ teto: 8_100_000, saldo: 1_700_000, pctBps: 7901, level: "OK", projecaoAnual: 6_981_818, projecaoLevel: "ATENCAO" });
  });
  it("T-F-009: seed + Caso 1 (6515000) = 80,43% ATENCAO", () => {
    const s = computeLimitStatus({ acumulado: 6_515_000, ano: 2026, dataAbertura: SEED_PROFILE.dataAbertura, now: NOW, params: P });
    expect(s.pctBps).toBe(8043);
    expect(s.level).toBe("ATENCAO");
  });
  it("T-F-006/007: fronteiras de EXCEDIDO", () => {
    expect(computeLimitStatus({ acumulado: 8_100_000, ano: 2026, dataAbertura: SEED_PROFILE.dataAbertura, now: NOW, params: P }).level).toBe("CRITICO");
    expect(computeLimitStatus({ acumulado: 8_100_001, ano: 2026, dataAbertura: SEED_PROFILE.dataAbertura, now: NOW, params: P }).level).toBe("EXCEDIDO_ATE_20");
    expect(computeLimitStatus({ acumulado: 9_720_001, ano: 2026, dataAbertura: SEED_PROFILE.dataAbertura, now: NOW, params: P }).level).toBe("EXCEDIDO_ACIMA_20");
  });
  it("T-F-011: DAS por tipo de atividade", () => {
    expect([dasMensal("SERVICOS", P), dasMensal("COMERCIO_INDUSTRIA", P), dasMensal("AMBOS", P)]).toEqual([8605, 8205, 8705]); // 2026: INSS R$ 81,05 + ISS R$ 5 / ICMS R$ 1
  });
  it("T-F-012: aporte sugerido do seed = 66787 (DAS 2026)", () => {
    expect(aporteSugerido({ acumulado: seedAcumulado, now: NOW, pctPoupanca: 0.1, tipo: "SERVICOS", params: P })).toBe(66787);
  });
  it("T-F-013: Selic 10000 x 12 meses", () => {
    const s = simulateSelic({ aporteMensal: 10000, meses: 12, selicAnual: 0.15 });
    expect(s).toMatchObject({ totalInvestido: 120000, saldoBruto: 129542, saldoLiquido: 127571, rendimentoLiquido: 7571 });
    expect(s.serie).toHaveLength(12);
    expect(s.serie[11].saldoBruto).toBe(s.saldoBruto);
  });
});
