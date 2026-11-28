"use client";
import React, { useRef } from "react";
import { useReducedMotion, useScrollProgress } from "../lib/motion";

// O problema, dito como a pessoa vive: as palavras acendem conforme a rolagem.
const TEXT = "Chega uma carta que ninguém entende. Depois o DAS, a nota que o cliente pediu, o limite do ano. Nada disso é o seu trabalho. Mas, se passar batido, a conta chega pra você.";
const WORDS = TEXT.split(" ");

export default function Statement() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  // Atualiza o DOM direto, sem re-renderizar a cada quadro.
  useScrollProgress(ref, (p) => {
    const el = ref.current;
    if (!el) return;
    const lit = Math.round(Math.min(1, Math.max(0, (p - 0.18) / 0.5)) * WORDS.length);
    el.style.setProperty("--lit", String(lit));
    const spans = el.querySelectorAll(".st-w");
    for (let i = 0; i < spans.length; i++) spans[i].classList.toggle("on", i < lit);
  }, { mode: "through", smoothing: 60, enabled: !reduced });

  return (
    <section ref={ref} className="statement dark" data-static={reduced ? "true" : undefined} aria-labelledby="statement-title">
      <h2 id="statement-title" className="sr-only">O problema</h2>
      <p className="st-text">
        {WORDS.map((w, i) => <span key={i} className="st-w">{w}{" "}</span>)}
      </p>
      <p className="st-turn">Então não resolva sozinho. Mande para o Emprio, do jeito que você falaria com alguém.</p>
    </section>
  );
}
