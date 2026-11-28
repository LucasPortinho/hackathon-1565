// Chamada final: a decisão, sem distração.
export default function Finale() {
  return (
    <section className="finale" data-theme="orange" aria-labelledby="finale-title">
      <div className="finale-copy">
        <h2 id="finale-title">Deixa a burocracia com a gente.</h2>
        <p>Grátis para começar. No celular ou no computador.</p>
        <a href="/criar-conta" className="e-button e-button--lg e-button--light">Começar grátis<Arrow /></a>
      </div>
    </section>
  );
}

export const Arrow = () => <svg className="arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
