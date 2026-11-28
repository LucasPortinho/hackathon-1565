// Valores de frontend/src/design/tokens.css. O vídeo só combina; não inventa cor nova.
import { Easing } from "remotion";

export const FPS = 30;
export const s = (sec: number) => Math.round(sec * FPS);

export const C = {
  paper: "#F7F5F0",
  paperDeep: "#EFECE5",
  surface: "#FFFFFF",
  ink: "#121110",
  muted: "#5F5B54",
  faint: "#77726A",
  line: "#E5E1D8",
  brand: "#CB491A",
  brandInk: "#A33A12",
  brandTint: "#F7E7DD",
  brandLight: "#F08A5D",
  ok: "#157347",
  nightText: "#F4F2EC",
};

export const FONT = "'Geist', -apple-system, system-ui, sans-serif";
export const MONO = "'Geist Mono', ui-monospace, monospace";

/** Sai rápido, assenta devagar. Nada quica. */
export const EASE = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

/** Gravação do app: o primeiro quadro de app.mp4 corresponde a este tempo do roteiro de gravação. */
export const REC_OFFSET = 0.133;
