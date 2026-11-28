// Landing page. Narrativa: promessa → problema → produto → confiança → decisão.
// Componente de servidor: todo o texto sai no HTML; só as partes interativas rodam no cliente.
import React from "react";
import "./landing.css";
import ScrollScene from "./scenes/ScrollScene";
import Nav from "./sections/Nav";
import Logo from "./sections/Logo";
import HeroComposer from "./sections/HeroComposer";
import LimitSimulator from "./sections/LimitSimulator";
import HoldToConfirm from "./sections/HoldToConfirm";
import People from "./sections/People";
import Finale, { Arrow } from "./sections/Finale";
import HashScroll from "./sections/HashScroll";

const PROBLEM = [
  { at: 0, title: "Chega uma carta que ninguém entende.", still: 60 },
  { at: 0.2, title: "Depois o DAS. A nota que o cliente pediu. O limite do ano.", still: 345 },
  { at: 0.44, title: "Nada disso é o seu trabalho.", text: "Mas se passar batido, a conta chega para você.", still: 540 },
  { at: 0.78, title: "Então não resolva sozinho.", text: "Mande para o Emprio, do jeito que você falaria com alguém.", still: 885, tone: "light" },
];

const DEMO = [
  { at: 0, tab: "Nota", jump: 370 / 1199, still: 380, title: "Peça a nota em uma frase.", text: "O Emprio monta o espelho da NFS-e. Você confere e confirma antes de usar." },
  { at: 1 / 3, tab: "Carta", jump: 780 / 1199, still: 780, title: "Mande a foto da carta.", text: "Ele explica em português claro e prepara uma minuta para você revisar." },
  { at: 2 / 3, tab: "Limite", jump: 1, still: 1195, title: "Saiba quanto ainda cabe.", text: "O faturamento do ano contra o teto do MEI, com alerta em 80% e 95%." },
];

const VERIFY = [
  { at: 0, still: 290, title: "A IA lê.", text: "E pode errar. Aqui ela deixa passar o desconto escrito em letra miúda." },
  { at: 0.36, still: 450, title: "O código confere.", text: "A soma não fecha com o total do documento. O resultado é barrado antes de chegar a você." },
  { at: 0.63, still: 880, title: "Só passa o que fecha.", text: "A IA relê, o código confere de novo e valida o CNPJ e a atividade." },
];

const RULES = [
  ["Nada anda sem o seu ok", "Pagamentos, envios e mudanças de cadastro são decisões suas."],
  ["Lei não se inventa", "Na minuta, a fundamentação sai de uma lista fixa. A IA só descreve os fatos."],
  ["Rascunho é rascunho", "Toda peça sai marcada para revisão. O Emprio não substitui contador ou advogado."],
];

const FAQ = [
  ["O Emprio é grátis?", "Você pode começar sem pagar nada."],
  ["Preciso entender de imposto ou contabilidade?", "Não. O Emprio explica tudo em português simples e só pergunta o que precisa saber."],
  ["Substitui o contador?", "Não. Ele ajuda na rotina do MEI: DAS, notas, declaração anual e lembretes. Quando o caso é mais complicado, vale falar com um contador."],
  ["Ainda não tenho MEI. Serve para mim?", "Serve. O Emprio te guia na abertura, que é gratuita, e ajuda a preparar o primeiro mês."],
  ["Meus dados estão seguros?", "Seus dados são usados só para resolver as suas coisas, e você pode apagar suas conversas quando quiser."],
];

export default function Landing() {
  return (
    <div className="lp">
      <noscript>
        <style>{`.lp .scene{height:auto!important}.lp .scene .scene-sticky{position:static!important;height:auto!important;display:block!important;overflow:visible!important}.lp .scene .scene-copy{position:static!important}.lp .scene .chapter{position:static!important;opacity:1!important;transform:none!important;width:auto!important;padding:32px 24px!important;text-align:left!important;color:inherit!important;display:block!important}.lp .scene .scene-stage,.lp .scene .scene-tabs{display:none!important}`}</style>
      </noscript>
      <a href="#conteudo" className="skip">Pular para o conteúdo</a>
      <Nav />
      <HashScroll />
      <main id="conteudo">
        <section id="topo" className="hero" data-theme="light">
          <p className="eyebrow">O assistente do MEI carioca</p>
          <h1><span>Menos burocracia.</span> <span><em>Mais tempo</em> pro seu trabalho.</span></h1>
          <div className="hero-bottom">
            <div className="hero-pitch">
              <p>Mande a carta, o orçamento ou a pergunta. O Emprio explica e deixa o próximo passo pronto para você revisar.</p>
              <div className="hero-actions">
                <a href="/entrar" className="btn">Começar grátis<Arrow /></a>
                <a href="#como" className="link">Ver como funciona</a>
              </div>
            </div>
            <HeroComposer />
          </div>
          <svg className="hero-line" viewBox="0 0 1440 150" preserveAspectRatio="none" aria-hidden="true">
            <path pathLength="1" d="M0 148C150 146 215 82 330 82s150 52 262 58c58 3 112-4 160-26 70-34 94-106 190-106 118 0 160 112 270 133 70 12 150 7 228 7" />
          </svg>
        </section>

        <ScrollScene id="como" className="scene-paper" theme="dark" scene="paperwork" length={480} chapters={PROBLEM}
          label="Carta da Prefeitura, guia do DAS, pedido de nota e alerta de limite se acumulam e depois se juntam numa única caixa de conversa."
          intro={<h2 className="sr-only">O problema: a burocracia do MEI</h2>} />

        <ScrollScene id="recursos" className="scene-demo" theme="light" scene="demo" length={520} chapters={DEMO} tabs
          label="Demonstração da interface: pedido de nota fiscal, leitura de uma carta da Prefeitura e consulta do limite do MEI."
          intro={<h2 className="eyebrow">Uma conversa, três problemas a menos</h2>} />

        <ScrollScene className="scene-verify" theme="dark" scene="verify" length={420} chapters={VERIFY}
          label="Exemplo: a IA soma um orçamento sem o desconto e chega a 1.200 reais. O código bloqueia porque o documento diz 1.150. Após a releitura, a soma, o CNPJ e a atividade são aprovados."
          intro={<><h2 className="eyebrow">Por que dá para confiar</h2><p className="verify-note">Exemplo com erro provocado para demonstração.</p></>} />

        <section className="limit" data-theme="light" aria-labelledby="limit-title">
          <div className="section-head">
            <h2 id="limit-title">Dezembro cabe no seu MEI?</h2>
            <p>Arraste e veja. O ponteiro responde na hora.</p>
          </div>
          <LimitSimulator />
        </section>

        <section id="confianca" className="control" data-theme="dark" aria-labelledby="control-title">
          <div>
            <h2 id="control-title">A última palavra é <em>sua.</em></h2>
            <ol>{RULES.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
          </div>
          <HoldToConfirm />
        </section>

        <section className="people" data-theme="light" aria-labelledby="people-title">
          <div className="section-head">
            <h2 id="people-title">Feito para quem trabalha de verdade.</h2>
            <p>Cabeleireiras, eletricistas, confeiteiras, entregadores. De Madureira à Barra.</p>
          </div>
          <People />
        </section>

        <section id="duvidas" className="faq" data-theme="light" aria-labelledby="faq-title">
          <h2 id="faq-title">Perguntas de quem está começando.</h2>
          <div>{FAQ.map(([q, a]) => <details key={q} name="faq"><summary>{q}<i aria-hidden="true" /></summary><p>{a}</p></details>)}</div>
        </section>

        <Finale />
      </main>
      <footer className="footer" data-theme="dark">
        <a href="#topo" className="brand"><Logo /><span>emprio</span></a>
        <nav aria-label="Rodapé">
          <a href="#como">O problema</a><a href="#recursos">Na prática</a><a href="#confianca">Segurança</a><a href="#duvidas">Dúvidas</a><a href="/entrar">Entrar</a>
        </nav>
        <p>Feito no Rio de Janeiro. O Emprio não é um órgão público.</p>
        <p>As telas e valores desta página são demonstrações.</p>
      </footer>
    </div>
  );
}
