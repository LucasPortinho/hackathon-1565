"use client";
import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../lib/motion";

// Uma frase só. O que muda é o que você manda, e o que o Emprio tirou dali.
const ITEMS = [
  { what: "a foto da carta", file: "carta-prefeitura.jpg", read: "Notificação 2026/0048213 · ISS de R$ 412,80 · prazo de 22 dias" },
  { what: "o PDF do banco", file: "extrato-novembro.pdf", read: "11 entradas · R$ 5.840,00 recebidos · 2 sem nota emitida" },
  { what: "a planilha de vendas", file: "vendas-2026.xlsx", read: "R$ 64.000,00 faturados no ano · 79% do teto do MEI" },
  { what: "o orçamento no Word", file: "orcamento-mar-azul.docx", read: "Troca de quadro · R$ 620,00 · pronto para virar nota" },
  { what: "o CSV da maquininha", file: "vendas-cartao.csv", read: "38 vendas no cartão · R$ 2.910,00 · taxa média de 2,4%" },
];

export default function Inputs() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [visible, setVisible] = useState(false);

  // Só gira enquanto a seção está na tela.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || reduced) return;
    const t = setInterval(() => setI((n) => (n + 1) % ITEMS.length), 2800);
    return () => clearInterval(t);
  }, [visible, reduced]);

  const it = ITEMS[i];
  return (
    <section ref={ref} className="inputs dark" aria-labelledby="inputs-title">
      <h2 id="inputs-title" className="in-line">
        <span className="sr-only">Mande do jeito que chegou: foto, PDF, planilha, Word ou CSV.</span>
        <span aria-hidden="true">Mande{" "}
          <span className="in-slot"><span key={i} className="in-word">{it.what}<b>.</b></span></span>
        </span>
      </h2>
      <div className="in-out" aria-hidden="true">
        <div key={i} className="in-result">
          <span className="in-file">{it.file}</span>
          <span className="in-arrow" />
          <span className="in-read">{it.read}</span>
        </div>
        <div className="in-ticks">{ITEMS.map((_, n) => <i key={n} data-on={n === i || undefined} />)}</div>
      </div>
      <p className="in-foot">O Emprio lê o arquivo, tira o que importa e diz o que fazer com isso.</p>
    </section>
  );
}
