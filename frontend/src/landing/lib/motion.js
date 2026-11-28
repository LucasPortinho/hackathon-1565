"use client";
import { useEffect, useRef, useState } from "react";

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function useMediaQuery(query) {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return match;
}

export const useReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");

/** Progresso 0..1 de uma seção. "pinned": enquanto o palco está preso; "through": enquanto ela cruza a tela. */
function measure(el, mode) {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  if (mode === "pinned") return clamp(-r.top / Math.max(1, r.height - vh));
  return clamp((vh - r.top) / (vh + r.height));
}

/**
 * Chama `onProgress` seguindo a rolagem, com uma leve suavização.
 * Não intercepta o scroll: só lê a posição. O loop para quando alcança o alvo
 * e fica desligado enquanto a seção está longe da tela.
 */
export function useScrollProgress(ref, onProgress, { mode = "pinned", smoothing = 90, enabled = true } = {}) {
  const callback = useRef(onProgress);
  callback.current = onProgress;
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let raf = 0, last = 0, current = measure(el, mode), visible = true;
    const tick = (t) => {
      const target = measure(el, mode);
      const dt = last ? Math.min(64, t - last) : 16;
      last = t;
      current += (target - current) * (smoothing ? 1 - Math.exp(-dt / smoothing) : 1);
      if (Math.abs(target - current) < 0.0004) current = target;
      callback.current(current);
      if (current !== target) raf = requestAnimationFrame(tick);
      else { raf = 0; last = 0; }
    };
    const wake = () => { if (visible && !raf) raf = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else callback.current(current = measure(el, mode)); }, { rootMargin: "25% 0px" });
    io.observe(el);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    callback.current(current);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("scroll", wake); window.removeEventListener("resize", wake); };
  }, [ref, mode, smoothing, enabled]);
}

export function scrollToProgress(section, p) {
  const top = section.getBoundingClientRect().top + window.scrollY;
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  window.scrollTo({ top: top + p * (section.offsetHeight - window.innerHeight), behavior });
}
