import { describe, it, expect } from "vitest";
import { CNAE_DEFAULTS } from "../src/defaults/cnaes.js";
import { OCUPACOES_MEI } from "../src/defaults/ocupacoes-mei.js";

const kindOf = (cnae: string) => CNAE_DEFAULTS.find((c) => c.cnae === cnae)?.kind;

describe("tabela de CNAEs do MEI (Anexo XI, Res. CGSN 140/2018)", () => {
  it("lista oficial tem entre 460 e 480 ocupações", () => {
    expect(OCUPACOES_MEI.length).toBeGreaterThanOrEqual(460);
    expect(OCUPACOES_MEI.length).toBeLessThanOrEqual(480);
  });

  it("não há par CNAE+ocupação repetido nem chave CNAE repetida nos defaults", () => {
    expect(new Set(OCUPACOES_MEI.map(([c, o]) => `${c}|${o}`)).size).toBe(OCUPACOES_MEI.length);
    expect(new Set(CNAE_DEFAULTS.map((c) => c.cnae)).size).toBe(CNAE_DEFAULTS.length);
  });

  it("todos os CNAEs seguem o formato NNNN-N/NN", () => {
    for (const c of CNAE_DEFAULTS) expect(c.cnae).toMatch(/^\d{4}-\d\/\d{2}$/);
  });

  it.each(["1091-1/02", "1091-1/01", "9602-5/01", "4321-5/00", "7420-0/01"])("%s é PERMITIDO", (c) => {
    expect(kindOf(c)).toBe("PERMITIDO");
  });

  it("confeiteiro(a) consta em 1091-1/02", () => {
    expect(CNAE_DEFAULTS.find((c) => c.cnae === "1091-1/02")?.ocupacao).toMatch(/CONFEITEIRO/);
  });

  it("todo CNAE da lista oficial está nos defaults como PERMITIDO", () => {
    for (const [cnae] of OCUPACOES_MEI) expect(kindOf(cnae)).toBe("PERMITIDO");
  });

  it("mantém os VEDADOS e nenhum deles aparece como permitido", () => {
    const vedados = CNAE_DEFAULTS.filter((c) => c.kind === "VEDADO");
    expect(vedados.length).toBeGreaterThanOrEqual(11);
    expect(kindOf("6911-7/01")).toBe("VEDADO");
    const oficiais = new Set(OCUPACOES_MEI.map(([c]) => c));
    for (const v of vedados) expect(oficiais.has(v.cnae)).toBe(false);
  });

  it("linhas curadas preservam item LC 116; as novas toleram itemLc116 nulo", () => {
    expect(CNAE_DEFAULTS.find((c) => c.cnae === "4321-5/00")?.itemLc116).toBe("7.02");
    const nova = CNAE_DEFAULTS.find((c) => c.cnae === "1091-1/02")!;
    expect(nova.itemLc116).toBeNull();
    expect(nova.descricaoServico).toBeTruthy();
  });
});
