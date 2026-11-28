"use client";
import { useEffect } from "react";

/**
 * Onde o navegador não tem animação guiada pela rolagem (animation-timeline),
 * os elementos .rv entram por IntersectionObserver. Assim o celular também anima.
 */
export default function Reveal() {
  useEffect(() => {
    if (CSS.supports?.("animation-timeline: view()")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(".lp");
    if (!root) return;
    root.setAttribute("data-rv-js", "");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("rv-in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    root.querySelectorAll(".rv").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
