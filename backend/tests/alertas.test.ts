// DAS por competência e alertas preventivos (SPEC Parte II, CA-INT-1 e CA-INT-3). Motores puros, com `now` fixo.
import { describe, expect, it } from "vitest";
import { situacaoDas, vencimentoDas } from "../src/engines/das.js";
import { computeAlertas, mesQueEstoura } from "../src/engines/alertas.js";
import { computeLimitStatus } from "../src/engines/treasury.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import type { ClienteCrm } from "../src/engines/crm.js";

const params = defaultRules().params;
const limite = (acumulado: number, now = "2026-11-28") => computeLimitStatus({ acumulado, ano: Number(now.slice(0, 4)), dataAbertura: "2022-03-01", now, params });
const das = (now: string, pagos: string[] = [], dataAbertura = "2022-03-01") =>
  situacaoDas({ ano: Number(now.slice(0, 4)), now, dataAbertura, pagos: pagos.map((competencia) => ({ competencia, pagoEm: now })), valor: 8605 });
const base = { now: "2026-11-28", clientes: [] as ClienteCrm[], prazos: [], dispensados: new Set<string>() };

describe("DAS por competência", () => {
  it("vence no dia 20 do mês seguinte, inclusive na virada do ano", () => {
    expect(vencimentoDas("2026-10")).toBe("2026-11-20");
    expect(vencimentoDas("2026-12")).toBe("2027-01-20");
  });
  it("classifica pago, vencido, a vencer, em aberto, futuro e anterior à abertura", () => {
    const s = (now: string, pagos: string[], abertura?: string) => Object.fromEntries(das(now, pagos, abertura).map((d) => [d.competencia, d.situacao]));
    const nov = s("2026-11-28", ["2026-09"], "2026-03-15");
    expect(nov["2026-02"]).toBe("NAO_SE_APLICA");
    expect(nov["2026-09"]).toBe("PAGO");
    expect(nov["2026-10"]).toBe("VENCIDO");
    expect(nov["2026-11"]).toBe("EM_ABERTO");
    expect(nov["2026-12"]).toBe("FUTURO");
    expect(s("2026-11-16", [])["2026-10"]).toBe("A_VENCER");
    expect(s("2026-11-20", [])["2026-10"]).toBe("A_VENCER");
    expect(s("2026-11-21", [])["2026-10"]).toBe("VENCIDO");
  });
});

describe("alertas", () => {
  const pagosAteSet = ["01", "02", "03", "04", "05", "06", "07", "08", "09"].map((m) => `2026-${m}`);

  it("demo de 28/11: teto em ATENÇÃO e DAS de outubro em atraso, nessa ordem de urgência", () => {
    const a = computeAlertas({ ...base, limite: limite(6_515_000), das: das("2026-11-28", pagosAteSet) });
    expect(a.map((x) => x.chave)).toEqual(["DAS_VENCIDO_2026-10", "TETO_ATENCAO_2026"]);
    expect(a[0].acao).toMatchObject({ tipo: "MARCAR_DAS_PAGO", competencia: "2026-10" });
  });

  it("vários DAS em atraso viram um alerta só", () => {
    const a = computeAlertas({ ...base, limite: limite(100_000), das: das("2026-11-28") });
    const dasAlerts = a.filter((x) => x.chave.startsWith("DAS"));
    expect(dasAlerts).toHaveLength(1);
    expect(dasAlerts[0].titulo).toMatch(/^10 DAS em atraso \(janeiro a outubro\)/);
  });

  it("projeção: no ritmo atual passa do teto antes de dezembro", () => {
    const l = limite(4_800_000, "2026-06-30"); // 8 mil/mês → passa em novembro
    expect(l.level).toBe("OK");
    expect(mesQueEstoura(l, 6)).toBe(11);
    const a = computeAlertas({ ...base, now: "2026-06-30", limite: l, das: das("2026-06-30", ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05"]) });
    expect(a.map((x) => x.titulo)).toContain("No ritmo atual, você passa do teto em novembro");
  });

  it("cliente com mais de 15 dias de atraso, prazo de defesa curto e DASN em maio", () => {
    const cliente = { key: "53729061000150", nome: "Academia Movimento", status: "ATRASADO", maiorAtrasoDias: 21, emAberto: 430_000 } as ClienteCrm;
    const a = computeAlertas({
      ...base, now: "2026-05-28", limite: limite(100_000, "2026-05-28"), das: das("2026-05-28", ["2026-01", "2026-02", "2026-03", "2026-04"]),
      clientes: [cliente], prazos: [{ runId: "r_1", numeroAuto: "2026/004417", dataLimite: "2026-06-01", diasRestantes: 4, valor: 110_400 }],
    });
    expect(a.map((x) => x.chave)).toEqual(["PRAZO_DEFESA_r_1", "COBRANCA_53729061000150_2026-05", "DASN_2025"]);
    expect(a[1].texto).toContain("R$ 4.300,00");
  });

  it("dispensar vale só para a chave daquele período", () => {
    const das2026 = das("2026-11-28", pagosAteSet);
    const a = computeAlertas({ ...base, limite: limite(6_515_000), das: das2026, dispensados: new Set(["TETO_ATENCAO_2026"]) });
    expect(a.map((x) => x.chave)).toEqual(["DAS_VENCIDO_2026-10"]);
  });
});
