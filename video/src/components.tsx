import React from "react";
import { AbsoluteFill, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { C, EASE, EASE_IN_OUT, FONT, REC_OFFSET, s } from "./theme";

/** Gravações do app: o primeiro quadro de cada arquivo corresponde a este tempo do roteiro de gravação. */
const GRAVACOES = { app: { src: "rec/app.mp4", offset: REC_OFFSET }, nota: { src: "rec/nota.mp4", offset: 0.073 } } as const;

/** Trecho da gravação real do app, a partir de `from` segundos (tempo da gravação). */
export const Rec: React.FC<{ from: number; take?: keyof typeof GRAVACOES }> = ({ from, take = "app" }) => (
  <OffthreadVideo src={staticFile(GRAVACOES[take].src)} startFrom={Math.max(0, s(from - GRAVACOES[take].offset))} muted
    style={{ width: 1920, height: 1080 }} />
);

type Key = { t: number; x: number; y: number; z: number };

/** Câmera sobre a gravação: aproxima e desloca até o ponto (x, y) do quadro 1920×1080, com zoom z. */
export const Cam: React.FC<{ keys: Key[]; children: React.ReactNode }> = ({ keys, children }) => {
  const f = useCurrentFrame();
  const t = keys.map((k) => s(k.t));
  const pick = (p: "x" | "y" | "z") => keys.length === 1 ? keys[0][p]
    : interpolate(f, t, keys.map((k) => k[p]), { easing: EASE_IN_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const z = pick("z");
  // Mantém o enquadramento dentro do quadro: nada de borda vazia ao aproximar.
  const half = (v: number, size: number) => Math.min(Math.max(v, size / 2 / z), size - size / 2 / z);
  const x = half(pick("x"), 1920), y = half(pick("y"), 1080);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 1920, height: 1080, transformOrigin: "0 0",
        transform: `translate(${960 - x * z}px, ${540 - y * z}px) scale(${z})` }}>
        {children}
      </div>
    </AbsoluteFill>
  );
};

/** Destaque em laranja sobre um elemento da gravação (coordenadas do quadro). Entra em `at`, sai em `until`. */
export const Mark: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; r?: number }> = ({ x, y, w, h, at, until, r = 12 }) => {
  const f = useCurrentFrame();
  const inn = interpolate(f, [s(at), s(at) + 14], [0, 1], { easing: EASE, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const out = until === undefined ? 1 : interpolate(f, [s(until) - 8, s(until)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const o = Math.min(inn, out);
  const pad = 8 + (1 - inn) * 10;
  return (
    <div style={{ position: "absolute", left: x - pad, top: y - pad, width: w + pad * 2, height: h + pad * 2, borderRadius: r + 4,
      border: `3px solid ${C.brand}`, background: "rgba(203,73,26,.06)", opacity: o, boxShadow: "0 0 0 6px rgba(203,73,26,.10)" }} />
  );
};

/** Anel de clique no ponto (x, y), no instante `at`. */
export const Click: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const f = useCurrentFrame() - s(at);
  if (f < 0 || f > 18) return null;
  const p = interpolate(f, [0, 18], [0, 1], { easing: EASE });
  const d = 30 + p * 60;
  return <div style={{ position: "absolute", left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: "50%",
    border: `3px solid ${C.brand}`, opacity: 1 - p }} />;
};

/** Legenda na parte de baixo. */
export const Caption: React.FC<{ text: string; from: number; to: number }> = ({ text, from, to }) => {
  const f = useCurrentFrame();
  if (f < s(from) || f > s(to)) return null;
  const o = interpolate(f, [s(from), s(from) + 6, s(to) - 5, s(to)], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const y = interpolate(f, [s(from), s(from) + 10], [8, 0], { easing: EASE, extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 64, display: "flex", justifyContent: "center", opacity: o, transform: `translateY(${y}px)` }}>
      <div style={{ maxWidth: 1240, padding: "14px 26px", borderRadius: 14, background: "rgba(18,17,16,.84)", color: C.nightText,
        font: `500 38px/1.3 ${FONT}`, letterSpacing: "-0.01em", textAlign: "center" }}>{text}</div>
    </div>
  );
};

/** Entrada padrão: sobe pouco e assenta. */
export const useRise = (at: number, dist = 24, dur = 18) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [s(at), s(at) + dur], [0, 1], { easing: EASE, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return { opacity: p, transform: `translateY(${(1 - p) * dist}px)` };
};

/** Corte suave entre cenas: o quadro entra em fade nos primeiros quadros. */
export const FadeIn: React.FC<{ frames?: number; children: React.ReactNode }> = ({ frames = 8, children }) => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ opacity: interpolate(f, [0, frames], [0, 1], { extrapolateRight: "clamp" }) }}>{children}</AbsoluteFill>;
};
