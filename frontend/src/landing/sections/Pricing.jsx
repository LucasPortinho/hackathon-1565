// Planos. Os mesmos limites que o backend aplica (tabela plans): mudou lá, muda aqui.
const Check = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7" /></svg>
);
const Arrow = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

const PLANS = [
  {
    slug: "gratis", name: "Grátis", price: "R$ 0", per: "para sempre",
    lead: "O essencial do MEI, sem pagar nada.",
    features: ["20 mensagens por dia com o assistente", "DAS, teto do ano e alertas", "Notas, despesas e clientes", "Leitura de 5 arquivos por mês", "Baixar ou apagar seus dados quando quiser"],
    cta: { href: "/criar-conta", text: "Começar grátis" },
  },
  {
    slug: "pro", name: "Pro", price: "R$ 19,90", per: "por mês",
    lead: "Para quem quer o Emprio cuidando de tudo.",
    features: ["Tudo do Grátis", "300 mensagens por dia", "Arquivos sem limite: PDF, planilha, Word, foto", "Cobrança pronta para o WhatsApp", "Minuta de contestação para cartas", "Reserva na Selic e projeção do ano"],
    cta: { href: "/criar-conta?plano=pro", text: "Assinar o Pro" },
  },
];

export default function Pricing() {
  return (
    <section id="planos" className="pricing" aria-labelledby="pricing-title">
      <div className="pricing-head">
        <h2 id="pricing-title" className="rv">Comece grátis.<br />Cresça quando quiser.</h2>
        <p className="rv">Sem fidelidade e sem letra miúda. Troque de plano quando quiser, direto na sua conta.</p>
      </div>
      <div className="plans">
        {PLANS.map((p) => (
          <article key={p.slug} className="plan rv" data-plan={p.slug} aria-labelledby={`plan-${p.slug}`}>
            <header>
              <h3 id={`plan-${p.slug}`}>{p.name}</h3>
              <p className="plan-lead">{p.lead}</p>
            </header>
            <p className="plan-price"><b>{p.price}</b><span>{p.per}</span></p>
            <ul>{p.features.map((f) => <li key={f}><Check />{f}</li>)}</ul>
            <a href={p.cta.href} className={`e-button e-button--lg e-button--block ${p.slug === "pro" ? "e-button--brand" : "e-button--quiet"}`}>{p.cta.text}<Arrow /></a>
          </article>
        ))}
      </div>
      <p className="pricing-note">Nesta versão de demonstração, o Pro é ativado sem cobrança.</p>
    </section>
  );
}
