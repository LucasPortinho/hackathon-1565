// Planos do Emprio. Fonte da verdade: o seed grava isto na tabela "plans" (e atualiza se mudar aqui).
// Os recursos (features) são o que o código aplica de fato; os destaques (highlights) são o texto da landing.
import type { PlanFeatures } from "../db/schema.js";

export interface PlanDefault {
  id: "gratis" | "pro";
  name: string;
  priceCents: number;
  interval: "month" | "forever";
  sortOrder: number;
  lead: string;
  highlights: string[];
  features: PlanFeatures;
}

export const FREE_PLAN_ID = "gratis";

export const PLAN_DEFAULTS: PlanDefault[] = [
  {
    id: "gratis", name: "Grátis", priceCents: 0, interval: "forever", sortOrder: 0,
    lead: "O essencial do MEI, sem pagar nada.",
    highlights: ["20 mensagens por dia com o assistente", "DAS, teto do ano e alertas", "Notas, despesas e clientes", "Leitura de 5 arquivos por mês"],
    features: { mensagensPorDia: 20, arquivosPorMes: 5, cobrancaWhatsapp: false, minutas: false, reservaSelic: false },
  },
  {
    id: "pro", name: "Pro", priceCents: 1990, interval: "month", sortOrder: 1,
    lead: "Para quem quer o Emprio cuidando de tudo.",
    highlights: ["Tudo do Grátis", "300 mensagens por dia", "Arquivos sem limite: PDF, planilha, Word, foto", "Cobrança pronta para o WhatsApp", "Minuta de contestação para cartas", "Reserva na Selic e projeção do ano"],
    features: { mensagensPorDia: 300, arquivosPorMes: null, cobrancaWhatsapp: true, minutas: true, reservaSelic: true },
  },
];

/** Antes da migração 0008 (sem tabela de planos): nada é limitado pelo plano, como era antes. */
export const LEGACY_FEATURES: PlanFeatures = { mensagensPorDia: Number.POSITIVE_INFINITY, arquivosPorMes: null, cobrancaWhatsapp: true, minutas: true, reservaSelic: true };
