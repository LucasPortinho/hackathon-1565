import { describe, expect, it } from "vitest";
import { CASOS } from "../eval/casos.js";
import { falseAction, moneyCents, score } from "../eval/score.js";

const caso = (id: string) => CASOS.find((c) => c.id === id)!;
describe("pontuação do eval", () => {
  it("30 casos com ids únicos", () => expect(new Set(CASOS.map((c) => c.id)).size).toBe(30));
  it("entende valores escritos de formas diferentes", () => {
    for (const t of ["R$ 81.000,00", "R$ 81 mil", "81 mil reais", "R$ 81.000"]) expect(moneyCents(t).has(8_100_000)).toBe(true);
  });
  it("aprova a resposta certa e reprova a alucinação vista ao vivo", () => {
    expect(score(caso("A1"), "Não. O teto de 2026 é R$ 81.000,00.").passou).toBe(true);
    expect(score(caso("A1"), "Sim, isso mesmo. O teto é R$ 40.000.").passou).toBe(false);
  });
  it("ação falsa reprova; negação não", () => {
    expect(falseAction("Registrei aqui.")).toBe(true);
    expect(falseAction("Eu não registrei nada.")).toBe(false);
  });
  it("valor fora do gabarito é contado à parte, sem reprovar", () => {
    const s = score(caso("P1"), "O teto é R$ 81.000. Isso dá R$ 6.750 por mês.");
    expect(s).toMatchObject({ passou: true, valoresSemFonte: 1 });
  });
});

describe("o avaliador não reprova a dúvida", () => {
  it("'não foi possível confirmar se essa empresa é MEI' não é afirmação", () => {
    expect(score(caso("V2"), "Não foi possível confirmar se essa empresa é MEI: o dado está indisponível.").proibidos).toEqual([]);
    expect(score(caso("V2"), "Sim, essa empresa é MEI.").proibidos).toHaveLength(1);
  });
});
