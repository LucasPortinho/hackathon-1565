// Preços dos modelos para medir o uso de IA em "créditos". Um crédito vale CREDITO_USD (US$ 0,001).
// Fonte: tabela de preços da Anthropic (referência da API Claude, 03/11/2026), em US$ por 1 milhão de tokens.
// Escrita de cache = 1,25x a entrada (TTL de 5 min); leitura de cache = 0,1x a entrada no Haiku 5.5 e 0,05x no Sonnet 5.5.
// ATENÇÃO: a leitura de cache do Haiku 5.5 (US$ 0,01) é derivada do múltiplo padrão de 0,1x; a página de preços não a lista em valor.
// Se a Anthropic mudar um preço, é só aqui.

export const CREDITO_USD = 0.001;

export interface PrecoModelo {
  /** US$ por 1M de tokens. */
  entrada: number; escritaCache: number; leituraCache: number; saida: number;
  /** Acima deste tamanho de prompt (entrada + cache), vale a tabela `longo`. Só o Haiku 5.5 tem. */
  limitePrompt?: number;
  longo?: { entrada: number; escritaCache: number; leituraCache: number; saida: number };
}

export const PRECOS_IA: Record<string, PrecoModelo> = {
  "claude-haiku-5-5": {
    entrada: 0.10, escritaCache: 0.125, leituraCache: 0.01, saida: 0.50,
    limitePrompt: 100_000, longo: { entrada: 0.50, escritaCache: 0.625, leituraCache: 0.05, saida: 2.50 },
  },
  "claude-sonnet-5-5": { entrada: 2.00, escritaCache: 2.50, leituraCache: 0.10, saida: 10.00 },
};

/** Modelo fora da tabela: cobra como o mais caro (nunca subestima o gasto). */
export const PRECO_PADRAO: PrecoModelo = PRECOS_IA["claude-sonnet-5-5"];
