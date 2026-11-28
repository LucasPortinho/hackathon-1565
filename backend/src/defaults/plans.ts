// Planos do Emprio. Fonte da verdade: o seed grava isto na tabela "plans" (e atualiza se mudar aqui).
// Os recursos (features) são o que o código aplica de fato; os destaques (highlights) são o texto da landing.
import type { PlanFeatures } from "../db/schema.js";

export interface PlanDefault {
  id: "gratis" | "pro" | "pro_anual";
  name: string;
  priceCents: number;
  interval: "month" | "year" | "forever";
  sortOrder: number;
  lead: string;
  highlights: string[];
  features: PlanFeatures;
}

export const FREE_PLAN_ID = "gratis";

/** Pacote avulso: perguntas extras, valem até o fim do mês da compra e passam por cima da janela semanal. */
export const PACOTE_PERGUNTAS = { quantidade: 200, precoCents: 990 };

/** Teto de gasto por conta e por dia, em créditos de IA (1 crédito = US$ 0,001). Trava do operador, vale em todos os planos. */
export const DAILY_CREDIT_CAP_PADRAO = 300;

const PRO_FEATURES = { perguntasMes: 400, perguntasSemana: 120, perguntasDia: 40, arquivosPorMes: 50, cobrancaWhatsapp: true, minutas: true, reservaSelic: true };

/**
 * Limites em perguntas ao assistente e arquivos lidos com IA. O que não usa IA (DAS, teto, alertas, notas, despesas,
 * clientes, leitura de XML) é ilimitado em todos os planos e nunca gasta cota. Pro anual = 10 mensalidades por 12 meses.
 */
export const PLAN_DEFAULTS: PlanDefault[] = [
  {
    id: "gratis", name: "Grátis", priceCents: 0, interval: "forever", sortOrder: 0,
    lead: "O essencial do MEI, sem pagar nada.",
    highlights: ["Gestão do MEI completa e ilimitada: DAS, teto, alertas, notas, clientes e leitura de XML", "30 perguntas ao assistente por mês", "3 arquivos lidos com IA por mês"],
    features: { perguntasMes: 30, perguntasSemana: 10, perguntasDia: 10, arquivosPorMes: 3, cobrancaWhatsapp: false, minutas: false, reservaSelic: false },
  },
  {
    id: "pro", name: "Pro", priceCents: 1990, interval: "month", sortOrder: 1,
    lead: "Para quem quer o Emprio cuidando de tudo.",
    highlights: ["Tudo do Grátis", "400 perguntas por mês", "50 arquivos lidos com IA por mês", "Cobrança pronta para o WhatsApp", "Minuta de contestação para cartas", "Projeção do ano e reserva na Selic"],
    features: PRO_FEATURES,
  },
  {
    id: "pro_anual", name: "Pro anual", priceCents: 19900, interval: "year", sortOrder: 2,
    lead: "O Pro por 12 meses, pagando 10: 2 meses grátis.",
    highlights: ["Tudo do Grátis", "400 perguntas por mês", "50 arquivos lidos com IA por mês", "Cobrança pronta para o WhatsApp", "Minuta de contestação para cartas", "Projeção do ano e reserva na Selic"],
    features: PRO_FEATURES,
  },
];

/** Antes da migração 0008 (sem tabela de planos): nada é limitado pelo plano, como era antes. */
export const LEGACY_FEATURES: PlanFeatures = { perguntasMes: null, perguntasSemana: null, perguntasDia: null, arquivosPorMes: null, cobrancaWhatsapp: true, minutas: true, reservaSelic: true };
