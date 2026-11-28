"use client";
import React, { useRef } from "react";
import Image from "next/image";
import { useReducedMotion, useScrollProgress } from "../lib/motion";

const PEOPLE = [
  { src: "/img/86f43de7812393ead5aae256baeb816c.jpg", job: "Cabeleireira", place: "Madureira", alt: "Cabeleireira olhando o celular no salão", position: "62% 50%" },
  { src: "/img/b4e4014938bca98e113bcb27279ac2bf.jpg", job: "Eletricista", place: "Tijuca", alt: "Eletricista com bolsa de ferramentas usando o celular", position: "50% 40%" },
  { src: "/img/7fd2caedf314651029a53b1bc6abb924.jpg", job: "Confeiteira", place: "Méier", alt: "Confeiteira usando o celular ao lado de uma forma de doces", position: "50% 45%" },
];

export default function People() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  useScrollProgress(ref, (p) => ref.current.style.setProperty("--p", p.toFixed(4)), { mode: "through", enabled: !reduced });
  return (
    <div ref={ref} className="people-grid">
      {PEOPLE.map((p) => (
        <figure key={p.job}>
          <div className="photo"><Image src={p.src} alt={p.alt} fill sizes="(max-width: 760px) 86vw, 33vw" style={{ objectFit: "cover", objectPosition: p.position }} /></div>
          <figcaption><b>{p.job}</b><span>{p.place}</span></figcaption>
        </figure>
      ))}
    </div>
  );
}
