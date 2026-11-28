"use client";
import React, { useRef } from "react";
import { clamp, useReducedMotion, useScrollProgress } from "../lib/motion";

/** Chamada final: o bondinho sobe até o topo conforme a pessoa chega ao fim da página. */
export default function Finale() {
  const ref = useRef(null);
  const car = useRef(null);
  const reduced = useReducedMotion();
  const place = (t) => {
    // Cabo reto do Morro da Urca (330,262) ao Pão de Açúcar (905,78).
    car.current?.setAttribute("transform", `translate(${330 + 575 * t} ${262 - 184 * t})`);
  };
  useScrollProgress(ref, (p) => place(clamp((p - 0.18) / 0.62)), { mode: "through", enabled: !reduced });
  return (
    <section ref={ref} className="finale" data-theme="orange" aria-labelledby="finale-title">
      <div className="finale-copy">
        <h2 id="finale-title">Deixa a burocracia com a gente.</h2>
        <p>Grátis para começar. No celular ou no computador.</p>
        <a href="/entrar" className="btn btn-light">Começar grátis<Arrow /></a>
      </div>
      <svg className="finale-hill" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path className="hill-back" d="M0 420V350C120 340 190 255 300 255c90 0 140 70 215 90 40 10 80 6 120-20 65-45 100-250 268-250 150 0 200 190 297 285v60Z" />
        <path className="hill-front" d="M0 420v-30c140-8 270-40 380-30 190 18 250 38 430 22 160-14 260-8 390 8v30Z" />
        <path d="M330 262 905 78" className="cable" />
        <g ref={car} transform={reduced ? "translate(905 78)" : "translate(330 262)"}>
          <path d="M0 0v20" className="cable" />
          <rect x="-24" y="18" width="48" height="34" rx="11" className="car" />
          <path d="M-15 31h30M-5 22v20M5 22v20" className="car-window" />
        </g>
      </svg>
    </section>
  );
}

export const Arrow = () => <svg className="arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
