// src/config/fiscal.ts — doc 00 §7.1. Valores "CONFIRMAR" devem ser conferidos no dia.
import type { Cents, ISODate } from "../contracts/index.js";

export const TETO_MEI_ANUAL: Cents = 8_100_000;           // R$ 81.000,00
export const TETO_MEI_MENSAL_PROPORCIONAL: Cents = 675_000;
// Salário mínimo 2026 (vigente desde 01/01/2026). INSS do MEI = 5% = R$ 81,05.
// Fonte: Agência Brasil, jan/2026 — ver docs/fontes-de-dados.md §2.
export const SALARIO_MINIMO: Cents = 162_100;             // R$ 1.621,00
export const DAS_ISS: Cents = 500;
export const DAS_ICMS: Cents = 100;
export const SELIC_ANUAL_PADRAO = 0.15;
export const PCT_POUPANCA_PADRAO = 0.10;
export const PRAZO_IMPUGNACAO_DIAS = 30;
export const MATH_TOLERANCE: Cents = 5;
export const MAX_STEPS = 5;
export const MAX_BLOCKED_ATTEMPTS_PER_TOOL = 2;
export const MODEL_ID = process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5-20251001";
export const DEMO_NOW: ISODate = "2026-11-28";
