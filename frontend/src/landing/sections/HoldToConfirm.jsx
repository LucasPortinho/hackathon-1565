"use client";
import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../lib/motion";

const HOLD_MS = 1100;

/** Demonstra a regra do produto: nada anda sem um gesto deliberado. Soltar antes cancela. */
export default function HoldToConfirm() {
  const reduced = useReducedMotion();
  const [done, setDone] = useState(false);
  const [holding, setHolding] = useState(false);
  const [released, setReleased] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    if (done || holding) return;
    setReleased(false); setHolding(true);
    timer.current = setTimeout(() => { setHolding(false); setDone(true); }, HOLD_MS);
  };
  const stop = () => {
    if (!holding) return;
    clearTimeout(timer.current); setHolding(false); setReleased(true);
  };
  const isKey = (e) => e.key === " " || e.key === "Enter";

  return (
    <div className="confirm" data-done={done}>
      <header><span>Antes de seguir, confira</span><span>demonstração</span></header>
      <h3>Espelho da NFS-e</h3>
      <dl>
        <div><dt>Para</dt><dd>Salão Estilo Madureira</dd></div>
        <div><dt>Serviço</dt><dd>Corte e coloração</dd></div>
        <div><dt>Valor</dt><dd>R$ 450,00</dd></div>
      </dl>
      {done ? (
        <button type="button" className="hold hold-done" onClick={() => setDone(false)}>Confirmado por você · refazer</button>
      ) : (
        <button type="button" className="hold" data-holding={holding} style={{ "--hold": `${HOLD_MS}ms` }}
          onPointerDown={(e) => { if (reduced || e.button !== 0) return; start(); }}
          onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => { if (reduced || !isKey(e)) return; e.preventDefault(); if (!e.repeat) start(); }}
          onKeyUp={(e) => { if (isKey(e)) stop(); }}
          // Um clique sem "segurar" confirma com movimento reduzido ou quando vem de tecnologia assistiva.
          onClick={(e) => { if (reduced || e.nativeEvent.detail === 0) setDone(true); }}>
          <i aria-hidden="true" /><span>{reduced ? "Confirmar" : holding ? "Continue segurando…" : "Segure para confirmar"}</span>
        </button>
      )}
      <p aria-live="polite">{done ? "Só agora o próximo passo é liberado." : released ? "Você soltou antes. Nada aconteceu." : "Soltou antes? Nada acontece."}</p>
    </div>
  );
}
