import { describe, expect, it } from "vitest";
import { classifyDoc, normalizeDoc, toCents, validateCnpj, validateCpf } from "../src/harness/validators.js";
import { TERM_DEFAULTS as PALAVRAS_VEDADAS } from "../src/defaults/terms.js";

describe("Módulo 11", () => {
  it("aceita CPF e CNPJ válidos da spec (§7.3) e o alfanumérico", () => {
    expect(validateCpf("31847592619")).toBe(true);
    expect(validateCpf("52998224725")).toBe(true);
    expect(validateCnpj("48173629000160")).toBe(true);
    expect(validateCnpj("37291584000101")).toBe(true);
    expect(validateCnpj(normalizeDoc("12.ABC.345/01DE-35"))).toBe(true);
  });
  it("rejeita DV errado e sequências repetidas", () => {
    expect(validateCpf("11111111111")).toBe(false);
    expect(validateCpf("31847592618")).toBe(false);
    expect(validateCnpj("48173629000161")).toBe(false);
    expect(validateCnpj("11111111111111")).toBe(false);
  });
  it("classifyDoc normaliza pontuação e identifica tipo", () => {
    expect(classifyDoc("37.291.584/0001-01")).toEqual({ tipo: "CNPJ", normalized: "37291584000101", valid: true });
    expect(classifyDoc("abc")).toBeNull();
  });
  it("toCents arredonda uma única vez", () => {
    expect(toCents(1150)).toBe(115000);
    expect(toCents(0.1 + 0.2)).toBe(30);
  });
  it("palavras vedadas estão normalizadas", () => {
    for (const p of PALAVRAS_VEDADAS) expect(p).toBe(p.toLowerCase());
  });
});
