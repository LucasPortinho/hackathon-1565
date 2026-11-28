// src/harness/validators.ts — puros. Módulo 11 conforme FLOW-01 §7.1 e §7.3.
import type { Cents, DocTipo } from "../contracts/index.js";

export function normalizeDoc(raw: string): string {
  return raw.replace(/[.\/\-\s]/g, "").toUpperCase();
}

export function validateCpf(doc: string): boolean {
  if (!/^\d{11}$/.test(doc)) return false;
  if (/^(\d)\1{10}$/.test(doc)) return false;
  const digits = doc.split("").map(Number);
  const dv = (len: number): number => {
    let soma = 0;
    for (let i = 0; i < len; i++) soma += digits[i] * (len + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === digits[9] && dv(10) === digits[10];
}

const CNPJ_W1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_W2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

export function validateCnpj(doc: string): boolean {
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(doc)) return false;
  if (/^(.)\1{13}$/.test(doc)) return false;
  const val = (c: string) => c.charCodeAt(0) - 48;
  const dvCalc = (base: string, pesos: number[]) => {
    let soma = 0;
    for (let i = 0; i < pesos.length; i++) soma += val(base[i]) * pesos[i];
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const dv1 = dvCalc(doc.slice(0, 12), CNPJ_W1);
  const dv2 = dvCalc(doc.slice(0, 12) + dv1, CNPJ_W2);
  return dv1 === val(doc[12]) && dv2 === val(doc[13]);
}

export function classifyDoc(raw: string): { tipo: DocTipo; normalized: string; valid: boolean } | null {
  const normalized = normalizeDoc(raw);
  if (/^\d{11}$/.test(normalized)) return { tipo: "CPF", normalized, valid: validateCpf(normalized) };
  if (/^[0-9A-Z]{12}[0-9]{2}$/.test(normalized)) return { tipo: "CNPJ", normalized, valid: validateCnpj(normalized) };
  return null;
}

/** Converte reais (number do modelo) em centavos inteiros. Única conversão do sistema. */
export function toCents(reais: number): Cents {
  return Math.round(reais * 100);
}
