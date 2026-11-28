import { describe, expect, it } from "vitest";
import { NORMAS_ESFERAS, TEMAS_ESFERAS, regrasDaEsfera } from "../src/data/legislacao-rio.js";

describe("legislação do MEI por esfera (federal x RJ x Rio)", () => {
  it("toda regra cita normas existentes, da mesma esfera ou federal", () => {
    for (const tema of TEMAS_ESFERAS) {
      expect(tema.regras.length).toBeGreaterThan(0);
      for (const r of tema.regras) {
        expect(r.normas.length).toBeGreaterThan(0);
        for (const n of r.normas) {
          const norma = NORMAS_ESFERAS[n];
          expect(norma, `${tema.id}: norma ${n}`).toBeDefined();
          expect([r.esfera, "FEDERAL"]).toContain(norma.esfera);
        }
      }
    }
  });
  it("ids de tema são únicos e todo tema tem ação para o agente", () => {
    const ids = TEMAS_ESFERAS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TEMAS_ESFERAS) expect(t.acaoAgente.length).toBeGreaterThan(10);
  });
  it("nota fiscal no Rio: Nota Carioca vedada ao MEI", () => {
    const [municipal] = regrasDaEsfera("NOTA_FISCAL", "MUNICIPAL_RIO");
    expect(municipal.regra).toMatch(/Nota Carioca vedada/);
    expect(municipal.confianca).toBe("CONFERIDO");
  });
  it("perdão da LC 238/2026 não alcança ICMS nem ISS", () => {
    expect(regrasDaEsfera("DIVIDAS", "ESTADUAL_RJ")[0].regra).toMatch(/não é perdoado/);
    expect(regrasDaEsfera("DIVIDAS", "MUNICIPAL_RIO")[0].regra).toMatch(/não é perdoado/);
    expect(regrasDaEsfera("INEXISTENTE", "FEDERAL")).toEqual([]);
  });
});
