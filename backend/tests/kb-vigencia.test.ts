// Manutenção da base legal (SPEC Parte II, CA-LEG-1 e CA-LEG-2). Este teste falha quando a base precisa de revisão:
// fonte marcada como conferida sem data, ou trecho que vence em até 30 dias sem um sucessor cadastrado.
import { describe, expect, it } from "vitest";
import { KB, KB_SOURCES } from "../src/knowledge/kb.js";
import { todaySP } from "../src/services/clock.js";
import { addDias } from "../src/engines/dates.js";

const soMotor = (fontes: string[]) => fontes.every((f) => KB_SOURCES[f]?.tipo === "MOTOR");

describe("base legal datada", () => {
  it("CA-LEG-1: toda fonte e todo trecho CONFERIDO tem verificadoEm (regras internas do app à parte)", () => {
    const fontes = Object.values(KB_SOURCES).filter((s) => s.confianca === "CONFERIDO" && s.tipo !== "MOTOR" && !s.verificadoEm).map((s) => s.id);
    const trechos = KB.filter((e) => e.confianca === "CONFERIDO" && !e.verificadoEm && !soMotor(e.fontes)).map((e) => e.id);
    expect(fontes).toEqual([]);
    expect(trechos).toEqual([]);
  });

  it("todo trecho cita fontes que existem", () => {
    expect(KB.flatMap((e) => e.fontes.filter((f) => !KB_SOURCES[f]).map((f) => `${e.id}→${f}`))).toEqual([]);
  });

  it("CA-LEG-2: trecho que vence em até 30 dias tem sucessor do mesmo tema a partir do fim", () => {
    const hoje = todaySP();
    const limite = addDias(hoje, 30);
    const semSucessor = KB
      .filter((e) => e.vigenciaFim && e.vigenciaFim > hoje && e.vigenciaFim <= limite)
      .filter((e) => !KB.some((o) => o !== e && o.tema === e.tema && o.vigenciaInicio <= e.vigenciaFim! && (o.vigenciaFim === null || o.vigenciaFim > e.vigenciaFim!)))
      .map((e) => `${e.id} (vence ${e.vigenciaFim})`);
    expect(semSucessor, "Atualize src/knowledge/kb.ts com a regra que vale depois").toEqual([]);
  });
});
