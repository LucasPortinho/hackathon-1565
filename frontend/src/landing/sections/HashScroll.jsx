"use client";
import { useEffect } from "react";

/**
 * Quem chega com âncora (ex.: /#confianca) é reposicionado depois que a rolagem nativa termina:
 * com `scroll-behavior: smooth` ela pode parar fora do lugar. Se a pessoa já rolou, não mexe.
 */
export default function HashScroll() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    let touched = false;
    const stop = () => { touched = true; };
    const events = ["wheel", "touchstart", "keydown", "pointerdown"];
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    const timers = [300, 900].map((ms) => setTimeout(() => {
      if (!touched) document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
    }, ms));
    return () => { timers.forEach(clearTimeout); events.forEach((e) => window.removeEventListener(e, stop)); };
  }, []);
  return null;
}
