"use client";
import React, { useRef } from "react";
import { useReducedMotion, useScrollProgress } from "../lib/motion";

// Novembro de 2026 começa num domingo. Cada marca é algo que o Emprio fez ou lembrou.
const FIRST_WEEKDAY = 0;
const DAYS = 30;
const EVENTS = {
  3: { title: "Carta da Prefeitura", text: "Explicada em português claro, com minuta pronta para revisar." },
  9: { title: "Nota de R$ 620", text: "Condomínio Mar Azul. Espelho conferido antes de emitir." },
  13: { title: "Alerta do DAS", text: "Vence em uma semana. R$ 86,05." },
  17: { title: "Cobrança pronta", text: "Um cliente com 15 dias de atraso. A mensagem ficou para você enviar." },
  20: { title: "DAS pago", text: "Pago no app oficial e marcado aqui por você.", key: "brand" },
  24: { title: "80% do teto", text: "Dezembro pede planejamento.", key: "warn" },
};
const ORDER = Object.keys(EVENTS).map(Number);
const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** O mês do MEI como um calendário editorial: as marcas aparecem conforme a rolagem. */
export default function Month() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  useScrollProgress(ref, (p) => {
    const el = ref.current;
    if (!el) return;
    const n = Math.round(Math.min(1, Math.max(0, (p - 0.22) / 0.42)) * ORDER.length);
    el.querySelectorAll("[data-event]").forEach((c) => c.classList.toggle("on", ORDER.indexOf(Number(c.dataset.event)) < n));
  }, { mode: "through", smoothing: 60, enabled: !reduced });

  const cells = [];
  for (let i = 0; i < FIRST_WEEKDAY; i++) cells.push(<div key={`v${i}`} className="mo-cell mo-void" aria-hidden="true" />);
  for (let d = 1; d <= DAYS; d++) {
    const e = EVENTS[d];
    cells.push(
      <div key={d} className={`mo-cell${e ? " mo-mark" : ""}`} data-event={e ? d : undefined} data-key={e?.key}>
        <span className="mo-day">{d}</span>
        {e && <span className="mo-note"><b>{e.title}</b><span>{e.text}</span></span>}
      </div>
    );
  }

  return (
    <section ref={ref} className="month dark" data-static={reduced ? "true" : undefined} aria-labelledby="month-title">
      <div className="month-head">
        <h2 id="month-title" className="rv">Um mês inteiro,<br />sem susto.</h2>
        <p className="rv">É assim que fica novembro de um eletricista em Botafogo. Cada data que pedia atenção chegou antes do problema, com o próximo passo pronto.</p>
      </div>
      <div className="mo-cal" role="presentation">
        <div className="mo-top" aria-hidden="true"><b>Novembro</b><span>2026</span></div>
        <div className="mo-week" aria-hidden="true">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
        <div className="mo-grid" aria-hidden="true">{cells}</div>
      </div>
      {/* Leitura linear para leitores de tela e para o celular */}
      <ol className="mo-list">
        {ORDER.map((d) => (
          <li key={d} data-key={EVENTS[d].key}>
            <span className="mo-date">{String(d).padStart(2, "0")} nov</span>
            <span><b>{EVENTS[d].title}.</b> {EVENTS[d].text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
