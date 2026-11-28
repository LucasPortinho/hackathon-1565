"use client";
import React, { useRef } from "react";
import { useReducedMotion, useScrollProgress } from "../lib/motion";

const PEOPLE = [
  { src: "/img/b4e4014938bca98e113bcb27279ac2bf.jpg", job: "Eletricista", place: "Botafogo", alt: "Eletricista com bolsa de ferramentas usando o celular", use: "Espelho da nota conferido antes de emitir." },
  { src: "/img/7fd2caedf314651029a53b1bc6abb924.jpg", job: "Confeiteira", place: "Méier", alt: "Confeiteira usando o celular ao lado de uma forma de doces", use: "O teto do ano acompanhado a cada venda." },
];

/** Dois retratos em composição editorial; as fotos deslizam pouco, em velocidades diferentes. */
export default function People() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  useScrollProgress(ref, (p) => ref.current?.style.setProperty("--p", p.toFixed(4)), { mode: "through", enabled: !reduced });
  return (
    <section ref={ref} className="people" aria-labelledby="people-title">
      <div className="people-head">
        <h2 id="people-title" className="rv">Feito para quem<br />trabalha de verdade.</h2>
        <p className="rv">Cabeleireiras, eletricistas, confeiteiras, entregadores. De Madureira à Barra, a rotina do MEI é a mesma: muito trabalho e pouco tempo para papel.</p>
      </div>
      <div className="people-grid">
        {PEOPLE.map((m) => (
          <figure key={m.job}>
            <div className="photo"><img src={m.src} alt={m.alt} loading="lazy" /></div>
            <figcaption><b>{m.job}</b><span>{m.place}</span><span className="use">{m.use}</span></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
