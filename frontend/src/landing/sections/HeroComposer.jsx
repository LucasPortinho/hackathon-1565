"use client";
import React, { useEffect, useState } from "react";
import { useReducedMotion, scrollToProgress } from "../lib/motion";

// `jump` = ponto da cena de demonstração em que aquele pedido já aparece resolvido.
const EXAMPLES = [
  { tab: "Emitir uma nota", text: "Emite uma nota de 450 pro Salão Estilo", jump: 370 / 1199 },
  { tab: "Entender uma carta", text: "Recebi essa carta. O que é isso?", jump: 780 / 1199 },
  { tab: "Ver meu limite", text: "Quanto ainda posso faturar este ano?", jump: 1 },
];

export default function HeroComposer() {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [chars, setChars] = useState(EXAMPLES[0].text.length);
  const [auto, setAuto] = useState(true);
  const text = EXAMPLES[index].text;

  useEffect(() => {
    if (reduced) { setChars(text.length); return; }
    if (chars < text.length) { const t = setTimeout(() => setChars((c) => c + 1), 34); return () => clearTimeout(t); }
    if (!auto) return;
    const t = setTimeout(() => { setIndex((i) => (i + 1) % EXAMPLES.length); setChars(0); }, 2600);
    return () => clearTimeout(t);
  }, [chars, text, auto, reduced]);

  const show = (i) => {
    const section = document.getElementById("recursos");
    if (section?.dataset.mode === "pinned") scrollToProgress(section, EXAMPLES[i].jump);
    else section?.scrollIntoView();
  };

  return (
    <div className="hero-composer" onPointerEnter={() => setAuto(false)} onPointerLeave={() => setAuto(true)} onFocus={() => setAuto(false)}>
      <button type="button" className="composer" onClick={() => show(index)} aria-label={`Ver demonstração: ${text}`}>
        <span aria-hidden="true">{text.slice(0, chars)}<i className="caret" /></span>
        <b aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg></b>
      </button>
      <div className="composer-examples" role="group" aria-label="Exemplos">
        {EXAMPLES.map((e, i) => (
          <button key={e.tab} type="button" aria-pressed={i === index}
            onClick={() => { setAuto(false); if (i === index) return show(i); setIndex(i); setChars(0); }}>{e.tab}</button>
        ))}
      </div>
    </div>
  );
}
