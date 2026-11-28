"use client";
import React, { useEffect, useRef, useState } from "react";
import Logo from "../../design/Logo";
import { useReducedMotion } from "../lib/motion";

// A conversa se encena sozinha quando o aparelho entra na tela: pergunta, digitando,
// resposta com o valor, "paguei", marcado como pago. Depois recomeça.
const STEPS = [
  { at: 400, show: 1 },               // pergunta
  { at: 1100, typing: true },         // Emprio digitando
  { at: 2200, show: 2 },              // resposta
  { at: 2900, show: 3 },              // card do DAS
  { at: 4300, show: 4 },              // "Paguei."
  { at: 5000, copied: true },         // card vira "Pago"
  { at: 6000, typing: true },
  { at: 6900, show: 5 },              // "Anotado..."
];
const LOOP = 10500;

export default function Pocket() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [s, setS] = useState({ show: 5, typing: false, copied: true }); // estático até animar

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || reduced) { setS({ show: 5, typing: false, copied: true }); return; }
    let timers = [];
    const run = () => {
      setS({ show: 0, typing: false, copied: false });
      let cur = { show: 0, typing: false, copied: false };
      for (const st of STEPS) {
        timers.push(setTimeout(() => {
          cur = { show: st.show ?? cur.show, typing: !!st.typing, copied: st.copied ?? cur.copied };
          setS(cur);
        }, st.at));
      }
      timers.push(setTimeout(run, LOOP));
    };
    run();
    return () => timers.forEach(clearTimeout);
  }, [visible, reduced]);

  const on = (n) => (s.show >= n ? "true" : undefined);
  return (
    <section ref={ref} className="pocket dark" aria-labelledby="pocket-title">
      <div className="pocket-copy">
        <h2 id="pocket-title" className="rv">Cabe no bolso.<br />E no intervalo.</h2>
        <p className="rv">Entre um cliente e outro, uma pergunta rápida resolve. Resposta curta, valor certo e o próximo passo pronto. Abre no navegador do celular, sem instalar nada.</p>
        <div className="pocket-cta rv">
          <a href="/criar-conta" className="e-button e-button--lg e-button--brand">Começar grátis<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></a>
          <span>Sem cartão. Sem instalar.</span>
        </div>
      </div>
      <div className="pocket-stage">
        {/* O sol laranja atrás do aparelho: o mesmo pôr do sol do Rio, em forma pura */}
        <span className="pocket-sun" aria-hidden="true" />
        <div className="phone" role="img" aria-label="Exemplo: a pessoa pergunta o valor do DAS, o Emprio responde R$ 86,05 com o vencimento e marca como pago quando ela avisa.">
          <div className="phone-screen">
            <div className="phone-bar"><span>9:41</span><i /></div>
            <div className="phone-head"><Logo size={20} /><b>emprio</b></div>
            <div className="phone-chat">
              <p className="ph-me" data-on={on(1)}>Quanto é o DAS desse mês?</p>
              <p className="ph-ai" data-on={on(2)}>R$ 86,05, vence dia 20. Você paga no app do MEI ou no banco.</p>
              <div className="ph-card" data-on={on(3)}>
                <span className="ph-label">DAS de novembro · vence 20/12</span>
                <b className="ph-amount">R$ 86,05</b>
                <span className="ph-btn" data-copied={s.copied || undefined}>{s.copied ? "Pago" : "A pagar"}</span>
              </div>
              <p className="ph-me" data-on={on(4)}>Paguei.</p>
              <p className="ph-ai" data-on={on(5)}>Anotado. O de dezembro aparece nos seus alertas antes de vencer.</p>
              <span className="ph-typing" data-on={s.typing || undefined}><i /><i /><i /></span>
            </div>
            <div className="phone-input"><span>Escreva para o Emprio</span><i /></div>
          </div>
        </div>
      </div>
    </section>
  );
}
