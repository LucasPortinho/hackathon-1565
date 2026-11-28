// Cena 1 — a papelada se acumula e converge numa única conversa.
import React from "react";
import { AbsoluteFill } from "remotion";
import { C, MONO, SANS, inOut, mix, ramp, useCurrentFrame, useVideoConfig } from "./kit";

const Bars = ({ widths }) => widths.map((w, i) => <div key={i} style={{ height: 6, width: `${w}%`, background: "#DAD6CC", borderRadius: 3, marginTop: 10 }} />);
const Sheet = ({ children, style }) => <div style={{ width: "100%", height: "100%", boxSizing: "border-box", background: "#FBFAF7", color: C.ink, padding: 20, borderRadius: 6, boxShadow: "0 30px 70px rgba(0,0,0,.45)", fontFamily: SANS, overflow: "hidden", ...style }}>{children}</div>;
const Kicker = ({ children }) => <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: ".1em", textTransform: "uppercase", color: C.muted }}>{children}</div>;

function Notice({ f }) {
  const hl = ramp(f, 400, 470);
  const mark = { background: `linear-gradient(90deg, rgba(228,87,46,.35) ${hl * 100}%, transparent ${hl * 100}%)` };
  return (
    <Sheet>
      <Kicker>Prefeitura · Secretaria de Fazenda</Kicker>
      <div style={{ fontSize: 17, fontWeight: 700, margin: "10px 0" }}>NOTIFICAÇÃO DE LANÇAMENTO</div>
      <div style={{ fontFamily: MONO, fontSize: 11.5, lineHeight: 1.75 }}>
        Fica V.Sa. <span style={mark}>notificada do lançamento</span> do ISSQN referente à competência 09/2026, apurado na forma da legislação em vigor. <span style={mark}>Prazo para impugnação</span> contado da ciência.
      </div>
      <Bars widths={[92, 74, 86]} />
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18, borderTop: `1px solid ${C.line}`, paddingTop: 12, fontFamily: MONO }}><span style={{ fontSize: 11 }}>TOTAL</span><b style={{ fontSize: 18, color: "#B93D16" }}>R$ 412,80</b></div>
    </Sheet>
  );
}
const Das = () => (
  <Sheet><Kicker>Documento de Arrecadação · DAS</Kicker><div style={{ fontSize: 22, fontWeight: 600, marginTop: 10 }}>Competência 11/2026</div><div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>Vence em 20 de dezembro</div>
    <div style={{ marginTop: 18, height: 38, background: `repeating-linear-gradient(90deg, ${C.ink} 0 2px, transparent 2px 5px, ${C.ink} 5px 9px, transparent 9px 11px)` }} /></Sheet>
);
const Chat = () => (
  <Sheet style={{ background: "#E7F6DA", borderRadius: 18, borderTopLeftRadius: 4 }}><div style={{ fontSize: 12, color: C.green, fontWeight: 600 }}>Salão Estilo</div><div style={{ fontSize: 18, lineHeight: 1.4, marginTop: 6 }}>Oi! Consegue me mandar a nota ainda hoje?</div><div style={{ fontSize: 11, color: C.muted, textAlign: "right", marginTop: 6 }}>18:47</div></Sheet>
);
const Limit = () => (
  <Sheet><Kicker>Limite do MEI · 2026</Kicker><div style={{ fontSize: 44, fontWeight: 600, letterSpacing: "-.04em", marginTop: 6 }}>82%</div><div style={{ height: 8, background: C.line, borderRadius: 4 }}><div style={{ width: "82%", height: "100%", background: C.orange, borderRadius: 4 }} /></div><div style={{ fontSize: 13, color: C.muted, marginTop: 10 }}>E dezembro ainda nem começou.</div></Sheet>
);
const Receipt = () => (
  <Sheet style={{ fontFamily: MONO }}><Kicker>Recibo · material</Kicker>{[["Tinturas", "180,00"], ["Produtos", "200,00"], ["Entrega", "20,00"]].map(([a, b]) => <div key={a} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginTop: 14 }}><span>{a}</span><span>{b}</span></div>)}</Sheet>
);
const Slip = () => <Sheet style={{ background: "#CFCBC1" }}><Bars widths={[70, 90, 55, 80, 40]} /></Sheet>;

// x/y em fração da área livre; z em px (negativo = mais longe); at = quadro de entrada.
const DOCS = [
  { C: Notice, w: 330, h: 330, x: 0.02, y: 0.02, r: -4, z: 60, at: -30 },
  { C: Das, w: 280, h: 170, x: -0.34, y: -0.18, r: 7, z: -90, at: 150 },
  { C: Chat, w: 260, h: 128, x: 0.35, y: -0.2, r: -6, z: 20, at: 210 },
  { C: Limit, w: 250, h: 190, x: 0.33, y: 0.27, r: 5, z: -40, at: 270 },
  { C: Receipt, w: 220, h: 170, x: -0.33, y: 0.26, r: -9, z: -10, at: 320 },
  ...Array.from({ length: 12 }, (_, i) => ({
    C: Slip, w: 130 + (i % 3) * 30, h: 110 + (i % 4) * 22,
    x: Math.cos(i * 2.4) * (0.28 + (i % 3) * 0.09), y: Math.sin(i * 2.4) * (0.26 + (i % 4) * 0.06),
    r: ((i * 37) % 40) - 20, z: -420 + (i % 5) * 55, at: 350 + i * 11,
  })),
];
const PROMPT = "Recebi essa carta. O que é isso?";

export default function Paperwork() {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const narrow = width < 760;
  const scale = Math.min(1.2, narrow ? width / 560 : Math.min(width / 1200, height / 760));
  // Área dos papéis: abaixo do texto no celular; ao centro/direita no desktop.
  const cx = width * (narrow ? 0.5 : 0.695), cy = height * (narrow ? 0.66 : 0.54);
  const spanX = narrow ? width * 0.78 : width * 0.46, spanY = height * (narrow ? 0.46 : 0.72);
  const endX = width / 2, endY = height * (narrow ? 0.7 : 0.72);
  const gather = ramp(f, 560, 700, inOut);
  const flood = ramp(f, 660, 760, inOut);
  const paper = ramp(f, 720, 820, inOut);
  const composer = ramp(f, 650, 740);
  const typed = PROMPT.slice(0, Math.round(PROMPT.length * ramp(f, 760, 860, (t) => t)));
  const push = 1 + ramp(f, 300, 560, inOut) * 0.1;
  const radius = Math.hypot(width, height);
  const cw = Math.min(width - 32, 660);

  return (
    <AbsoluteFill style={{ background: C.ink, overflow: "hidden", fontFamily: SANS }}>
      <AbsoluteFill style={{ perspective: 1400, transform: `scale(${push})`, transformOrigin: `${cx}px ${cy}px` }}>
        {DOCS.map((d, i) => {
          const enter = ramp(f, d.at, d.at + 90);
          if (enter <= 0) return null;
          const g = ramp(f, 560 + (i % 7) * 7, 690 + (i % 7) * 7, inOut);
          const drift = Math.sin((f + i * 53) / 70) * 6 * (1 - g);
          const x = mix(cx + d.x * spanX, endX, g), y = mix(cy + d.y * spanY, endY, g) + drift;
          const z = mix(mix(d.z - 1100, d.z, enter), 0, g);
          return (
            <div key={i} style={{ position: "absolute", left: 0, top: 0, width: d.w, height: d.h, opacity: Math.min(1, enter * 1.6) * (1 - ramp(g, 0.72, 1)),
              transform: `translate3d(${x - d.w / 2}px, ${y - d.h / 2}px, ${z}px) rotate(${mix(d.r + (1 - enter) * 18, 0, g)}deg) scale(${scale * mix(1, 0.18, g)})` }}>
              <d.C f={f} />
            </div>
          );
        })}
      </AbsoluteFill>
      {flood > 0 ? <div style={{ position: "absolute", left: endX - radius, top: endY - radius, width: radius * 2, height: radius * 2, borderRadius: "50%", background: C.orange, transform: `scale(${flood})` }} /> : null}
      {paper > 0 ? <div style={{ position: "absolute", left: endX - radius, top: endY - radius, width: radius * 2, height: radius * 2, borderRadius: "50%", background: C.paper, transform: `scale(${paper})` }} /> : null}
      {composer > 0 ? (
        <div style={{ position: "absolute", left: endX - cw / 2, top: endY - 38, width: cw, height: 76, boxSizing: "border-box", borderRadius: 38, background: C.white, display: "flex", alignItems: "center", gap: 14, padding: "0 12px 0 28px", opacity: composer, transform: `scale(${mix(0.4, 1, composer)})`, boxShadow: "0 24px 70px rgba(20,19,17,.22)" }}>
          <span style={{ flex: 1, fontSize: narrow ? 15 : 21, color: typed ? C.ink : C.muted, whiteSpace: "nowrap", overflow: "hidden" }}>
            {typed || "Pergunte sobre seu MEI"}{typed && gather > 0.9 ? <span style={{ display: "inline-block", width: 2, height: "1em", background: C.orange, marginLeft: 3, verticalAlign: "-.15em", opacity: Math.floor(f / 12) % 2 }} /> : null}
          </span>
          <span style={{ width: 52, height: 52, flex: "none", borderRadius: 26, background: typed.length === PROMPT.length ? C.orange : C.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5" /><path d="m5 12 7-7 7 7" /></svg>
          </span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
