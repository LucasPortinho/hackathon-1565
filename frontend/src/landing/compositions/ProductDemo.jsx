// Cena 2 — três pedidos resolvidos na própria interface do produto. 400 quadros por capítulo.
import React from "react";
import { AbsoluteFill } from "remotion";
import { C, MONO, SANS, brl, inOut, mix, ramp, useCurrentFrame, useFit, useVideoConfig } from "./kit";

const LEN = 400;

const Svg = ({ d, size = 16, stroke = "currentColor", w = 1.8 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

/** Entra empurrando a conversa para cima. */
function Item({ f, at, h, align = "flex-start", children }) {
  const p = ramp(f, at, at + 28);
  if (p <= 0) return null;
  return (
    <div style={{ flex: "none", maxHeight: p < 1 ? p * h : undefined, overflow: p < 1 ? "hidden" : "visible", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
      <div style={{ paddingTop: 14, opacity: p, transform: `translateY(${(1 - p) * 18}px)`, display: "flex", flexDirection: "column", alignItems: align }}>{children}</div>
    </div>
  );
}
const User = ({ children }) => <div style={{ background: "#F0EEE8", borderRadius: 20, padding: "10px 16px", fontSize: 15, maxWidth: 360 }}>{children}</div>;
const Ai = ({ children }) => <div style={{ fontSize: 15.5, lineHeight: 1.55, maxWidth: 430 }}>{children}</div>;
const Card = ({ children, style }) => <div style={{ border: `1px solid ${C.line}`, borderRadius: 16, background: C.white, width: "min(400px, 100%)", ...style }}>{children}</div>;
const Row = ({ k, v }) => <div style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "6px 16px", fontSize: 14 }}><span style={{ color: C.muted }}>{k}</span><span style={{ textAlign: "right" }}>{v}</span></div>;

function Thinking({ f, from, to, text }) {
  if (f < from || f >= to) return null;
  return (
    <div style={{ paddingTop: 14, display: "flex", alignItems: "center", gap: 8, color: C.muted, fontSize: 14 }}>
      {text}<span style={{ display: "flex", gap: 4 }}>{[0, 1, 2].map((i) => <i key={i} style={{ width: 5, height: 5, borderRadius: 3, background: C.muted, opacity: Math.floor(f / 7) % 3 === i ? 1 : 0.25 }} />)}</span>
    </div>
  );
}

function NotaScene({ f }) {
  const press = ramp(f, 262, 274) * (1 - ramp(f, 276, 292));
  const done = f >= 284;
  const cursor = ramp(f, 205, 258, inOut);
  return (
    <>
      <Item f={f} at={62} h={70} align="flex-end"><User>Emite uma nota de 450 pro Salão Estilo</User></Item>
      <Thinking f={f} from={88} to={130} text="Preparando o espelho da nota" />
      <Item f={f} at={130} h={60}><Ai>Montei o espelho. Confere os dados?</Ai></Item>
      <Item f={f} at={150} h={250}>
        <Card style={{ position: "relative" }}>
          <div style={{ padding: "14px 16px 6px", fontWeight: 600 }}>NFS-e de serviço</div>
          <Row k="Para" v="Salão Estilo Madureira" /><Row k="Serviço" v="Corte e coloração" /><Row k="Valor" v="R$ 450,00" />
          <div style={{ marginTop: 8, borderTop: `1px solid ${C.line}`, padding: "12px 16px" }}>
            {done ? <div style={{ height: 40, display: "flex", alignItems: "center", gap: 8, color: C.green, fontSize: 14, fontWeight: 500 }}><Svg d="M20 6 9 17l-5-5" w={2.4} />Confirmado por você</div>
              : <div style={{ height: 40, borderRadius: 20, background: C.ink, color: C.white, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 500, transform: `scale(${1 - press * 0.05})` }}>Confirmar</div>}
          </div>
          {cursor > 0 && f < 320 ? (
            <svg width="26" height="26" viewBox="0 0 24 24" style={{ position: "absolute", left: mix(430, 205, cursor), top: mix(240, 178, cursor), transform: `scale(${1 - press * 0.18})`, opacity: 1 - ramp(f, 300, 320), filter: "drop-shadow(0 3px 5px rgba(0,0,0,.3))" }}><path d="M5 3l14 7.5-6.2 1.6L10 18.5z" fill={C.ink} stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" /></svg>
          ) : null}
        </Card>
      </Item>
      <Item f={f} at={308} h={90}>
        <Card style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, boxSizing: "border-box" }}>
          <span style={{ width: 38, height: 38, borderRadius: 10, background: C.orange, color: C.white, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4M9 15l2 2 4-4" size={20} /></span>
          <span style={{ display: "flex", flexDirection: "column" }}><b style={{ fontSize: 14, fontWeight: 600 }}>Espelho da NFS-e pronto</b><span style={{ fontSize: 13, color: C.muted }}>Para copiar no emissor nacional</span></span>
        </Card>
      </Item>
    </>
  );
}

function LetterScene({ f }) {
  const scan = ramp(f, 62, 150, inOut);
  return (
    <>
      <Item f={f} at={20} h={210} align="flex-end">
        <div style={{ width: 230, height: 150, borderRadius: 14, background: "#E9E6DE", padding: 12, boxSizing: "border-box", position: "relative", overflow: "hidden" }}>
          <div style={{ background: "#FFFDF8", height: "100%", padding: 10, boxSizing: "border-box", fontFamily: MONO, fontSize: 8.5, lineHeight: 1.7, transform: "rotate(-2deg)" }}><b>NOTIFICAÇÃO DE LANÇAMENTO</b><br />Fica V.Sa. notificada do lançamento do ISSQN referente à competência 09/2026…<br /><b style={{ fontSize: 12, color: "#B93D16" }}>R$ 412,80</b></div>
          {scan > 0 && scan < 1 ? <div style={{ position: "absolute", left: 0, right: 0, top: `${scan * 100}%`, height: 2, background: C.orange, boxShadow: `0 0 18px 6px rgba(228,87,46,.4)` }} /> : null}
        </div>
        <div style={{ height: 8 }} /><User>O que é isso?</User>
      </Item>
      <Thinking f={f} from={80} to={162} text="Lendo sua carta" />
      <Item f={f} at={162} h={110}><Ai><b style={{ fontWeight: 600 }}>É uma cobrança de ISS de R$ 412,80.</b> Em regra, o MEI já paga esse imposto dentro do DAS. Vale contestar.</Ai></Item>
      <Item f={f} at={235} h={210}>
        <Card>
          <div style={{ padding: "14px 16px 6px", fontWeight: 600 }}>Minuta de contestação</div>
          {["Fatos da cobrança", "Fundamento de uma lista fixa", "Pedidos e anexos"].map((t, i) => {
            const p = ramp(f, 258 + i * 26, 282 + i * 26);
            return <div key={t} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 16px", fontSize: 14, opacity: 0.35 + p * 0.65 }}><span style={{ width: 18, height: 18, borderRadius: 9, background: p > 0.6 ? C.green : C.line, color: C.white, display: "flex", alignItems: "center", justifyContent: "center" }}>{p > 0.6 ? <Svg d="M20 6 9 17l-5-5" size={11} w={3.4} /> : null}</span>{t}</div>;
          })}
          <div style={{ margin: "8px 0 0", padding: "11px 16px", borderTop: `1px solid ${C.line}`, fontSize: 12.5, color: C.muted }}>Revise antes de protocolar.</div>
        </Card>
      </Item>
    </>
  );
}

function LimitScene({ f }) {
  const fill = ramp(f, 140, 270, inOut);
  const value = Math.round((67200 * fill) / 100) * 100;
  const pct = (value / 81000) * 100;
  return (
    <>
      <Item f={f} at={40} h={70} align="flex-end"><User>Quanto ainda posso faturar?</User></Item>
      <Thinking f={f} from={66} to={108} text="Somando suas notas do ano" />
      <Item f={f} at={108} h={270}>
        <Card style={{ padding: 20, boxSizing: "border-box" }}>
          <div style={{ fontSize: 13, color: C.muted }}>Faturado em 2026</div>
          <div style={{ fontSize: 48, fontWeight: 600, letterSpacing: "-.045em", fontVariantNumeric: "tabular-nums" }}>{brl(value, false)}</div>
          <div style={{ position: "relative", height: 14, borderRadius: 7, background: "#EDEAE3", marginTop: 10 }}>
            <div style={{ width: `${pct}%`, height: "100%", borderRadius: 7, background: pct >= 80 ? C.orange : C.ink }} />
            {[80, 95].map((m) => <div key={m} style={{ position: "absolute", left: `${m}%`, top: -5, bottom: -5, width: 2, background: C.ink }}><span style={{ position: "absolute", top: 28, left: -12, fontFamily: MONO, fontSize: 11, color: C.muted }}>{m}%</span></div>)}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 34, fontSize: 14 }}><span style={{ color: C.muted }}>Limite R$ 81.000</span><b style={{ fontWeight: 600 }}>{Math.floor(pct)}% usado</b></div>
        </Card>
      </Item>
      <Item f={f} at={290} h={80}><Ai>Ainda cabem <b style={{ fontWeight: 600 }}>R$ 13.800</b> este ano. Você passou de 80%, então vale planejar dezembro.</Ai></Item>
    </>
  );
}

const SCENES = [
  { title: "Nota fiscal", C: NotaScene },
  { title: "Carta da Prefeitura", C: LetterScene },
  { title: "Limite do MEI", C: LimitScene },
];

export default function ProductDemo() {
  const f = useCurrentFrame();
  const { width } = useVideoConfig();
  const compact = width < 600;
  const W = compact ? 390 : 880, H = compact ? 540 : 640;
  const fit = useFit(W, H, compact ? 10 : 36);
  const index = Math.min(2, Math.floor(f / LEN));
  const enter = ramp(f, 0, 50);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", fontFamily: SANS, color: C.ink }}>
      <div style={{ width: W, height: H, flex: "none", transform: `scale(${fit * mix(0.94, 1, enter)})`, borderRadius: compact ? 30 : 20, background: C.white, display: "flex", overflow: "hidden", boxShadow: "0 1px 0 rgba(20,19,17,.06), 0 40px 90px -30px rgba(20,19,17,.35)", border: `1px solid ${C.line}` }}>
        {!compact ? (
          <div style={{ width: 220, background: "#F7F6F2", borderRight: `1px solid ${C.line}`, padding: 16, boxSizing: "border-box" }}>
            <div style={{ display: "flex", gap: 6 }}>{[0, 1, 2].map((i) => <i key={i} style={{ width: 11, height: 11, borderRadius: 6, background: "#DDD9CF" }} />)}</div>
            <div style={{ fontSize: 19, fontWeight: 600, letterSpacing: "-.035em", margin: "22px 0 18px" }}>emprio</div>
            <div style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>Conversas</div>
            {SCENES.map((s, i) => <div key={s.title} style={{ padding: "9px 10px", borderRadius: 10, fontSize: 13.5, background: i === index ? "#EBE8E0" : "transparent", fontWeight: i === index ? 600 : 400 }}>{s.title}</div>)}
          </div>
        ) : null}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", position: "relative" }}>
          <div style={{ height: 52, flex: "none", borderBottom: `1px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 600 }}>{SCENES[index].title}</div>
          <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
            {SCENES.map((s, i) => {
              const local = f - i * LEN;
              if (local < -1 || local > LEN) return null;
              const exit = i < 2 ? ramp(local, LEN - 30, LEN, inOut) : 0;
              return (
                <div key={s.title} style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: compact ? "0 16px 14px" : "0 44px 18px", opacity: 1 - exit, transform: `translateY(${-exit * 40}px)` }}>
                  <s.C f={local} />
                </div>
              );
            })}
          </div>
          <Composer f={f - index * LEN} index={index} compact={compact} />
        </div>
      </div>
    </AbsoluteFill>
  );
}

const TYPING = ["Emite uma nota de 450 pro Salão Estilo", "O que é isso?", "Quanto ainda posso faturar?"];
const TYPE_AT = [[0, 58], [0, 18], [0, 36]];
function Composer({ f, index, compact }) {
  const [a, b] = TYPE_AT[index];
  const sent = f >= b + 4;
  const text = sent ? "" : TYPING[index].slice(0, Math.round(TYPING[index].length * ramp(f, a, b, (t) => t)));
  return (
    <div style={{ flex: "none", margin: compact ? "0 12px 14px" : "0 44px 20px", height: 52, borderRadius: 26, border: `1px solid ${C.line}`, display: "flex", alignItems: "center", gap: 10, padding: "0 6px 0 20px", boxShadow: "0 6px 20px rgba(20,19,17,.06)" }}>
      <span style={{ flex: 1, fontSize: 14.5, whiteSpace: "nowrap", overflow: "hidden", color: text ? C.ink : C.muted }}>{text || "Pergunte sobre seu MEI"}</span>
      <span style={{ width: 40, height: 40, borderRadius: 20, background: text ? C.ink : "#D6D3CA", color: C.white, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d="M12 19V5M5 12l7-7 7 7" size={18} w={2.2} /></span>
    </div>
  );
}
