// Planos do Emprio, no mesmo formato de GET /api/plans (backend/src/defaults/plans.ts é a fonte da verdade).
// Serve para a landing (estática, sem chamar a API) e como reserva no app enquanto a API não responde.
// Mudou lá, mude aqui.

export const PLANS = [
  {
    slug: "gratis", name: "Grátis", price: "R$ 0", per: "para sempre", priceCents: 0, interval: "forever",
    lead: "O essencial do MEI, sem pagar nada.",
    features: ["20 mensagens por dia com o assistente", "DAS, teto do ano e alertas", "Notas, despesas e clientes", "Leitura de 5 arquivos por mês"],
    limits: { mensagensPorDia: 20, arquivosPorMes: 5, cobrancaWhatsapp: false, minutas: false, reservaSelic: false },
  },
  {
    slug: "pro", name: "Pro", price: "R$ 19,90", per: "por mês", priceCents: 1990, interval: "month",
    lead: "Para quem quer o Emprio cuidando de tudo.",
    features: ["Tudo do Grátis", "300 mensagens por dia", "Arquivos sem limite: PDF, planilha, Word, foto", "Cobrança pronta para o WhatsApp", "Minuta de contestação para cartas", "Reserva na Selic e projeção do ano"],
    limits: { mensagensPorDia: 300, arquivosPorMes: null, cobrancaWhatsapp: true, minutas: true, reservaSelic: true },
  },
];

/** Formato do Pricing.jsx da landing: o mesmo plano com o botão. */
export const LANDING_PLANS = PLANS.map((p) => ({
  ...p,
  cta: p.slug === "pro" ? { href: "/app?tela=conta&plano=pro", text: "Assinar o Pro" } : { href: "/app", text: "Começar grátis" },
}));
