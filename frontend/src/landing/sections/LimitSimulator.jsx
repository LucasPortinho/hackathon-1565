"use client";
import React, { useState } from "react";

const TETO = 81000;      // ano-calendário de 2026
const BILLED = 67200;    // exemplo: faturado até novembro

/** Mesmas faixas do motor do backend (80%, 95%, 100% e 120%), comparando só inteiros. */
function level(total) {
  if (total * 100 < TETO * 80) return { key: "ok", name: "Com folga", text: "Você fecha o ano abaixo de 80% do teto." };
  if (total * 100 < TETO * 95) return { key: "warn", name: "Atenção", text: "Passou de 80%. Vale planejar as próximas notas." };
  if (total <= TETO) return { key: "risk", name: "Risco crítico", text: "Muito perto do teto. Confira antes de fechar outra venda." };
  if (total * 100 <= TETO * 120) return { key: "over", name: "Acima do teto", text: "Excesso de até 20%: em regra, o desenquadramento vale a partir do ano seguinte." };
  return { key: "over", name: "Mais de 20% acima", text: "O desenquadramento pode retroagir a janeiro. Fale com um contador." };
}
const brl = (n) => "R$ " + n.toLocaleString("pt-BR");
const ARC = (r, a, b) => {
  const p = (d) => [200 + r * Math.sin((d * Math.PI) / 180), 200 - r * Math.cos((d * Math.PI) / 180)].map((n) => n.toFixed(2)).join(" ");
  return `M ${p(a)} A ${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${p(b)}`;
};
const angle = (pct) => -110 + (Math.min(135, pct) / 135) * 220;

export default function LimitSimulator() {
  const [december, setDecember] = useState(6000);
  const total = BILLED + december;
  const pct = (total / TETO) * 100;
  const l = level(total);
  return (
    <div className="sim" data-level={l.key}>
      <div className="sim-gauge">
        <svg viewBox="0 0 400 290" role="img" aria-label={`${Math.floor(pct)}% do teto`}>
          <path d={ARC(168, -110, 110)} className="gauge-track" />
          <path d={ARC(168, -110, angle(pct))} className="gauge-value" />
          {[80, 95].map((m) => <path key={m} d={ARC(168, angle(m) - 0.5, angle(m) + 0.5)} className="gauge-mark" />)}
          {[[80, "80%"], [95, "95%"]].map(([m, t]) => {
            const rad = (angle(m) * Math.PI) / 180;
            return <text key={t} className="gauge-label" x={(200 + 136 * Math.sin(rad)).toFixed(1)} y={(204 - 136 * Math.cos(rad)).toFixed(1)} textAnchor="middle">{t}</text>;
          })}
          <g className="gauge-needle" style={{ transform: `rotate(${angle(pct)}deg)` }}><path d="M200 66 L194 200 L206 200 Z" /></g>
          <circle cx="200" cy="200" r="15" className="gauge-hub" />
          <text className="gauge-pct" x="200" y="272" textAnchor="middle">{Math.floor(pct)}%</text>
        </svg>
      </div>
      <div className="sim-panel">
        <label htmlFor="december">Quanto você espera faturar em dezembro?</label>
        <output htmlFor="december">{brl(december)}</output>
        <input id="december" type="range" min="0" max="40000" step="500" value={december} onChange={(e) => setDecember(Number(e.target.value))}
          style={{ "--fill": `${(december / 40000) * 100}%` }} aria-valuetext={brl(december)} />
        <div className="sim-result" aria-live="polite">
          <strong>{l.name}</strong>
          <p>{l.text}</p>
          <p className="sim-total">Ano fechado em <b>{brl(total)}</b> de {brl(TETO)}.</p>
        </div>
        <small>Exemplo com {brl(BILLED)} já faturados em 2026. Em 2027, a LC 238/2026 eleva o teto para R$ 110.000.</small>
      </div>
    </div>
  );
}
