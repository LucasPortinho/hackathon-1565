// Planos do Emprio, no mesmo formato de GET /api/plans (backend/src/defaults/plans.ts é a fonte da verdade).
// Serve para a landing (estática, sem chamar a API) e como reserva no app enquanto a API não responde.
// Mudou lá, mude aqui.

const PRO_FEATURES = ["Tudo do Grátis", "400 perguntas por mês", "50 arquivos lidos com IA por mês", "Cobrança pronta para o WhatsApp", "Minuta de contestação para cartas", "Projeção do ano e reserva na Selic"];
const PRO_LIMITS = { perguntasMes: 400, perguntasSemana: 120, perguntasDia: 40, arquivosPorMes: 50, cobrancaWhatsapp: true, minutas: true, reservaSelic: true };

export const PLANS = [
  {
    slug: "gratis", name: "Grátis", price: "R$ 0", per: "para sempre", priceCents: 0, interval: "forever",
    lead: "O essencial do MEI, sem pagar nada.",
    features: ["Gestão do MEI completa e ilimitada: DAS, teto, alertas, notas, clientes e leitura de XML", "30 perguntas ao assistente por mês", "3 arquivos lidos com IA por mês"],
    limits: { perguntasMes: 30, perguntasSemana: 10, perguntasDia: 10, arquivosPorMes: 3, cobrancaWhatsapp: false, minutas: false, reservaSelic: false },
  },
  {
    slug: "pro", name: "Pro", price: "R$ 19,90", per: "por mês", priceCents: 1990, interval: "month",
    lead: "Para quem quer o Emprio cuidando de tudo.", features: PRO_FEATURES, limits: PRO_LIMITS,
  },
  {
    slug: "pro_anual", name: "Pro anual", price: "R$ 199,00", per: "por ano", priceCents: 19900, interval: "year",
    lead: "O Pro por 12 meses, pagando 10: 2 meses grátis.", features: PRO_FEATURES, limits: PRO_LIMITS,
  },
];

/** Pacote avulso: perguntas extras até o fim do mês (backend/src/defaults/plans.ts). */
export const PACOTE = { quantidade: 200, preco: "R$ 9,90" };

/** Formato do Pricing.jsx da landing: o mesmo plano com o botão. */
export const LANDING_PLANS = PLANS.map((p) => ({
  ...p,
  cta: p.slug !== "gratis" ? { href: "/app?tela=conta&plano=pro", text: "Assinar o Pro" } : { href: "/app", text: "Começar grátis" },
}));
