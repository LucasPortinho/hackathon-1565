// Créditos de IA: o gasto em dólares de uma chamada ao modelo, na unidade do plano (1 crédito = US$ 0,001).
import { CREDITO_USD, PRECO_PADRAO, PRECOS_IA } from "../defaults/precos-ia.js";

export interface TokensUso { entrada: number; saida: number; escritaCache: number; leituraCache: number }

/** Custo em dólares da chamada, pelo preço do modelo. */
export function custoUsd(modelo: string, t: TokensUso): number {
  const p = PRECOS_IA[modelo] ?? PRECO_PADRAO;
  const prompt = t.entrada + t.escritaCache + t.leituraCache;
  const tabela = p.limitePrompt && p.longo && prompt > p.limitePrompt ? p.longo : p;
  return (t.entrada * tabela.entrada + t.escritaCache * tabela.escritaCache + t.leituraCache * tabela.leituraCache + t.saida * tabela.saida) / 1_000_000;
}

/** Créditos da chamada, arredondados para cima (chamada com algum token custa ao menos 1). */
export function calcCreditos(modelo: string, t: TokensUso): number {
  const total = t.entrada + t.saida + t.escritaCache + t.leituraCache;
  if (total <= 0) return 0;
  // O arredondamento tolera o ruído de ponto flutuante (0.001/0.001 = 1.0000000000000002).
  return Math.max(1, Math.ceil(Math.round((custoUsd(modelo, t) / CREDITO_USD) * 1e6) / 1e6));
}
