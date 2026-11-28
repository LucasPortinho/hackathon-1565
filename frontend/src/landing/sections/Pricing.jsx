"use client";
import React, { useState } from "react";
// Planos. Os mesmos limites que o backend aplica (tabela plans): mudou lá, muda aqui.
const Check = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7" /></svg>
);
const Arrow = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

const PRO_FEATURES = ["Tudo do Grátis", "400 perguntas por mês", "50 arquivos lidos com IA por mês", "Cobrança pronta para o WhatsApp", "Minuta de contestação para cartas", "Projeção do ano e reserva na Selic"];
const PLANS = [
  {
    slug: "gratis", name: "Grátis", price: "R$ 0", per: "para sempre",
    lead: "O essencial do MEI, sem pagar nada.",
    features: ["Gestão do MEI completa e ilimitada: DAS, teto, alertas, notas, clientes e leitura de XML", "30 perguntas ao assistente por mês", "3 arquivos lidos com IA por mês", "Baixar ou apagar seus dados quando quiser"],
    cta: { href: "/criar-conta", text: "Começar grátis" },
  },
  {
    slug: "pro", name: "Pro", price: "R$ 19,90", per: "por mês",
    annual: { price: "R$ 199", per: "por ano", save: "2 meses grátis" },
    lead: "Para quem quer o Emprio cuidando de tudo.",
    features: PRO_FEATURES,
    cta: { href: "/criar-conta?plano=pro", text: "Assinar o Pro" },
  },
];

export default function Pricing() {
  const [anual, setAnual] = useState(false);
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
            {p.annual ? (
              <div className="plan-cycle" role="group" aria-label="Cobrança do Pro">
                <button type="button" aria-pressed={!anual} onClick={() => setAnual(false)}>Mensal</button>
                <button type="button" aria-pressed={anual} onClick={() => setAnual(true)}>Anual</button>
              </div>
            ) : null}
            <p className="plan-price"><b>{p.annual && anual ? p.annual.price : p.price}</b><span>{p.annual && anual ? p.annual.per : p.per}</span>{p.annual && anual ? <em className="plan-save">{p.annual.save}</em> : null}</p>
            <ul>{p.features.map((f) => <li key={f}><Check />{f}</li>)}</ul>
            <a href={p.cta.href} className={`e-button e-button--lg e-button--block ${p.slug === "pro" ? "e-button--brand" : "e-button--quiet"}`}>{p.cta.text}<Arrow /></a>
          </article>
        ))}
      </div>
      <p className="pricing-more">Precisa de mais? Pacote de 200 perguntas por R$ 9,90.</p>
      <p className="pricing-note">Nesta versão de demonstração, o pagamento é simulado.</p>
    </section>
  );
}
