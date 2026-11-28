// Cena 3 — a IA lê, o código confere. Mesmo exemplo do cenário 1 do backend (soma com desconto).
import React from "react";
import { AbsoluteFill } from "remotion";
import { C, MONO, SANS, brl, mix, ramp, useCurrentFrame, useFit, useVideoConfig } from "./kit";

const ITEMS = [
  { label: "Troca do quadro de distribuição", value: 650, at: 80 },
  { label: "6 tomadas de 20 A", value: 300, at: 140 },
  { label: "Disjuntores e material", value: 250, at: 200 },
  { label: "desconto à vista", value: -50, at: 500, small: true },
];

export default function Verification() {
  const f = useCurrentFrame();
  const { width } = useVideoConfig();
  const compact = width < 640;
  const W = compact ? 380 : 880, H = compact ? 600 : 520;
  const fit = useFit(W, H, 10);
  const sum = ITEMS.reduce((s, it) => s + it.value * ramp(f, it.at, it.at + 36), 0);
  const blocked = f >= 330 && f < 560;
  const ok = f >= 590;
  const shake = f >= 330 && f < 370 ? Math.sin(f * 1.7) * 9 * (1 - ramp(f, 330, 370)) : 0;
  const color = ok ? C.mint : blocked ? C.red : C.paper;
  const status = ok ? "Aprovado pelo código" : blocked ? "Bloqueado: a soma não bate" : f >= 80 ? "A IA está lendo" : "Aguardando documento";
  const enter = ramp(f, 0, 70);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", fontFamily: SANS }}>
      <div style={{ width: W, height: H, flex: "none", transform: `scale(${fit})`, display: "flex", flexDirection: compact ? "column" : "row", gap: compact ? 22 : 56, alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: compact ? 340 : 390, flex: "none", background: "#FBFAF7", color: C.ink, borderRadius: 6, padding: compact ? "18px 20px" : "28px 28px 32px", boxSizing: "border-box", fontFamily: MONO, transform: `translateY(${(1 - enter) * 70}px) rotate(${mix(-7, -1.5, enter)}deg)`, opacity: enter, boxShadow: "0 50px 90px -20px rgba(0,0,0,.6)" }}>
          <div style={{ fontSize: 11, letterSpacing: ".1em", color: C.muted }}>ORÇAMENTO Nº 0142 · BOTAFOGO</div>
          <div style={{ borderTop: `1px dashed ${C.ink}`, margin: "14px 0 4px" }} />
          {ITEMS.map((it) => {
            const reading = f >= it.at && f < it.at + 55;
            const found = it.small && ramp(f, 480, 515);
            return (
              <div key={it.label} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: it.small ? "4px 6px" : "9px 6px", fontSize: it.small ? (found > 0 ? mix(10, 13, found) : 10) : 13, color: it.small && !(found > 0) ? "#8F8C83" : C.ink, background: reading ? "rgba(228,87,46,.2)" : "transparent", borderRadius: 4 }}>
                <span>{it.label}</span><span style={{ whiteSpace: "nowrap" }}>{it.value < 0 ? "− " : ""}{brl(Math.abs(it.value))}</span>
              </div>
            );
          })}
          <div style={{ borderTop: `1px dashed ${C.ink}`, margin: "10px 0 12px" }} />
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 17, fontWeight: 500, padding: "0 6px", outline: blocked ? `2px solid ${C.red}` : "none", outlineOffset: 4 }}><span>TOTAL</span><span>R$ 1.150,00</span></div>
        </div>
        <div style={{ width: compact ? 340 : 410, flex: "none", color: C.paper, transform: `translateX(${shake}px)` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: MONO, fontSize: 12.5, letterSpacing: ".06em", textTransform: "uppercase", color }}><i style={{ width: 9, height: 9, borderRadius: 5, background: color }} />{status}</div>
          <div style={{ fontSize: compact ? 58 : 70, whiteSpace: "nowrap", fontWeight: 600, letterSpacing: "-.055em", fontVariantNumeric: "tabular-nums", color, lineHeight: 1.1, marginTop: 6 }}>{brl(Math.round(sum))}</div>
          <div style={{ fontSize: 15, color: "#A9A59B", marginTop: 6, minHeight: 22 }}>{ok ? "Soma dos itens igual ao total do documento." : blocked ? "Itens somam R$ 1.200,00. O documento diz R$ 1.150,00." : "Soma dos itens lidos"}</div>
          <div style={{ marginTop: compact ? 16 : 30, borderTop: "1px solid #34312C" }}>
            {[["Soma confere", 600], ["CNPJ com dígito válido", 680], ["Atividade permitida ao MEI", 760]].map(([t, at]) => {
              const p = ramp(f, at, at + 36);
              return (
                <div key={t} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: compact ? "10px 0" : "15px 0", borderBottom: "1px solid #34312C", fontSize: 16, color: p > 0.5 ? C.paper : "#66625A" }}>
                  {t}
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke={C.mint} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0} /></svg>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}
