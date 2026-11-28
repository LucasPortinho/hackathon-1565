import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export const C = {
  ink: "#141311", ink2: "#201E1B", paper: "#F6F4EF", white: "#FFFFFF", orange: "#E4572E",
  muted: "#6B6963", line: "#E5E2DA", green: "#157347", mint: "#6FD6A0", red: "#E5484D",
};
export const SANS = "'Geist',-apple-system,system-ui,sans-serif";
export const MONO = "'Geist Mono',ui-monospace,SFMono-Regular,Menlo,monospace";

export const out = Easing.bezier(0.16, 1, 0.3, 1);
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);

/** 0..1 entre os quadros a e b, com curva. */
export const ramp = (frame, a, b, easing = out) =>
  interpolate(frame, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });

export const mix = (a, b, t) => a + (b - a) * t;

/** Ajusta um desenho de tamanho fixo (w × h) à área disponível. */
export function useFit(w, h, pad = 0) {
  const { width, height } = useVideoConfig();
  return Math.min((width - pad * 2) / w, (height - pad * 2) / h);
}

export { useCurrentFrame, useVideoConfig };

export const brl = (n, cents = true) =>
  "R$ " + n.toLocaleString("pt-BR", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
