"use client";
import React, { useState } from "react";

const TETO = 81000;      // ano-calendário de 2026
const BILLED = 64000;    // exemplo: faturado até novembro

/** Mesmas faixas do motor do backend (80%, 95%, 100% e 120%). */
function level(total) {
  if (total * 100 < TETO * 80) return { key: "ok", name: "Com folga", text: "Você fecha o ano abaixo de 80% do teto." };
  if (total * 100 < TETO * 95) return { key: "warn", name: "Atenção", text: "Passou de 80%. Vale planejar as próximas notas." };
  if (total <= TETO) return { key: "risk", name: "Muito perto do teto", text: "Confira antes de fechar outra venda." };
  if (total * 100 <= TETO * 120) return { key: "over", name: "Acima do teto", text: "Até 20% acima: em regra, você sai do MEI a partir do ano seguinte." };
  return { key: "over", name: "Mais de 20% acima", text: "A saída do MEI pode valer desde janeiro. Fale com um contador." };
}
const brl = (n) => "R$ " + n.toLocaleString("pt-BR");
const MAX = 30000;

export default function LimitSimulator() {
  const [december, setDecember] = useState(6000);
  const total = BILLED + december;
  const pct = (total / TETO) * 100;
  const l = level(total);
  return (
    <div className="sim" data-level={l.key}>
      <div className="sim-input">
        <label htmlFor="december">Quanto você espera faturar em dezembro?</label>
        <output htmlFor="december" className="sim-value">{brl(december)}</output>
        <input id="december" type="range" min="0" max={MAX} step="500" value={december} onChange={(e) => setDecember(Number(e.target.value))}
          style={{ "--fill": `${(december / MAX) * 100}%` }} aria-valuetext={brl(december)} />
        <div className="sim-scale" aria-hidden="true"><span>R$ 0</span><span>{brl(MAX)}</span></div>
      </div>
      <div className="sim-result" aria-live="polite">
        <div className="sim-figure">
          <span className="sim-pct">{Math.floor(pct)}%</span>
          <span className="sim-of">do teto de {brl(TETO)}</span>
        </div>
        <div className="sim-bar" aria-hidden="true">
          <div><i style={{ width: `${Math.min(100, pct)}%` }} /></div>
          <b style={{ left: "80%" }} /><b style={{ left: "95%" }} />
          <small style={{ left: "80%" }}>80%</small><small style={{ left: "95%" }}>95%</small>
        </div>
        <p className="sim-status"><strong>{l.name}.</strong> {l.text}</p>
        <p className="sim-total">Ano fechado em <b>{brl(total)}</b>. Exemplo com {brl(BILLED)} já faturados.</p>
      </div>
    </div>
  );
}
