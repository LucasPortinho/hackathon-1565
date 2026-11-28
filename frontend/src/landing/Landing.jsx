// Landing page. Narrativa: promessa → problema → produto em uso → o mês → raiz local → confiança → prova → decisão.
// Componente de servidor: o texto sai no HTML; só as partes interativas rodam no cliente.
import React from "react";
import "./landing.css";
import Nav from "./sections/Nav";
import Logo from "./sections/Logo";
import Statement from "./sections/Statement";
import ProductTour from "./sections/ProductTour";
import LimitSimulator from "./sections/LimitSimulator";
import DecisionLog from "./sections/DecisionLog";
import Inputs from "./sections/Inputs";
import Pocket from "./sections/Pocket";
import Pricing from "./sections/Pricing";
import People from "./sections/People";
import Month from "./sections/Month";
import Rio from "./sections/Rio";
import Finale, { Arrow } from "./sections/Finale";
import HashScroll from "./sections/HashScroll";
import Reveal from "./sections/Reveal";

const RULES = [
  ["Nada anda sem o seu ok.", "Pagamentos, envios e mudanças de cadastro são decisões suas. O Emprio prepara; você confirma."],
  ["Lei não se inventa.", "Valores, prazos e citações vêm de fontes conferidas. O código barra o que não fecha antes de chegar a você."],
  ["Rascunho é rascunho.", "Toda minuta sai marcada para revisão. O Emprio não substitui contador nem advogado."],
];

const FAQ = [
  ["O Emprio é grátis?", "Você pode começar sem pagar nada, no celular ou no computador."],
  ["Preciso entender de imposto?", "Não. O Emprio explica em português simples e só pergunta o que precisa saber para resolver."],
  ["Ele substitui o contador?", "Não. Ele cuida da rotina do MEI: DAS, notas, cobranças e o teto do ano. Quando o caso é mais complicado, ele diz que vale falar com um contador."],
  ["Ainda não tenho MEI. Serve para mim?", "Serve. O Emprio explica como abrir, que é gratuito, e acompanha o primeiro mês."],
  ["Quanto custa?", "O plano Grátis não custa nada. O Pro sai por R$ 19,90 por mês, sem fidelidade. Nesta versão de demonstração, ele é ativado sem cobrança."],
  ["Meus dados estão seguros?", "Seus dados ficam na sua conta, servem só para resolver as suas coisas e você pode apagar suas conversas quando quiser."],
];

export default function Landing() {
  return (
    <div className="lp">
      <a href="#conteudo" className="skip">Pular para o conteúdo</a>
      <Nav />
      <HashScroll />
      <Reveal />
      <main id="conteudo">
        <section id="topo" className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">Menos burocracia.<br /><em>Mais tempo</em> pro seu trabalho.</h1>
            <p>Mande a carta, o orçamento ou a pergunta. O Emprio explica, confere e deixa o próximo passo pronto para você aprovar.</p>
            <div className="hero-actions">
              <a href="/criar-conta" className="e-button e-button--lg">Começar grátis<Arrow /></a>
              <a href="#pratica" className="link">Ver na prática</a>
            </div>
            <p className="hero-note">Feito no Rio, para quem é MEI ou quer ser.</p>
          </div>
          <figure className="hero-media">
            <div className="hero-photo">
              <img src="/img/86f43de7812393ead5aae256baeb816c.jpg" alt="Cabeleireira sorrindo enquanto usa o celular no salão" fetchPriority="high" />
            </div>
            {/* O produto no momento real de uso: o aviso chega enquanto ela trabalha. */}
            <div className="hero-notice" aria-hidden="true">
              <span className="hero-notice-app"><Logo size={20} />Emprio<i>agora</i></span>
              <b>DAS de novembro: R$ 86,05</b>
              <span>Vence dia 20. Já está nos seus alertas.</span>
            </div>
            <div className="hero-reply" aria-hidden="true">Valeu!</div>
            <figcaption className="sr-only">Exemplo: o Emprio avisa do DAS e prepara o pagamento para ela aprovar.</figcaption>
          </figure>
        </section>

        <Statement />

        <ProductTour />
        <Month />
        <Rio />

        <section id="confianca" className="trust" aria-labelledby="trust-title">
          <div className="trust-copy">
            <h2 id="trust-title" className="rv">A última palavra<br />é <em>sua</em>.</h2>
            <dl className="rules">
              {RULES.map(([t, d]) => <div key={t} className="rv"><dt>{t}</dt><dd>{d}</dd></div>)}
            </dl>
          </div>
          <div className="trust-demo rv">
            <DecisionLog />
          </div>
        </section>

        <section className="limit" aria-labelledby="limit-title">
          <div className="limit-head">
            <h2 id="limit-title" className="rv">Dezembro cabe<br />no seu MEI?</h2>
            <p className="rv">Arraste e veja na hora quanto do teto de 2026 o seu ano vai usar.</p>
          </div>
          <LimitSimulator />
        </section>

        <Inputs />
        <People />
        <Pocket />
        <Pricing />

        <section id="duvidas" className="faq dark" aria-labelledby="faq-title">
          <h2 id="faq-title" className="rv">Perguntas de quem está começando.</h2>
          <div className="faq-list">
            {FAQ.map(([q, a]) => <details key={q} name="faq"><summary>{q}<i aria-hidden="true" /></summary><p>{a}</p></details>)}
          </div>
        </section>

        <Finale />
      </main>
      <footer className="footer">
        <div className="footer-top">
          <a href="#topo" className="brand"><Logo /><span>emprio</span></a>
          <nav aria-label="Rodapé">
            <a href="#pratica">Na prática</a><a href="#confianca">Segurança</a><a href="#duvidas">Dúvidas</a><a href="/entrar">Entrar</a>
          </nav>
        </div>
        <p>Feito no Rio de Janeiro. O Emprio não é um órgão público. As telas e valores desta página são exemplos.</p>
      </footer>
    </div>
  );
}
