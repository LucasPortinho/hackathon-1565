"use client";
import React, { useEffect, useRef, useState } from "react";
import Logo from "./Logo";

const LINKS = [["#como", "O problema"], ["#recursos", "Na prática"], ["#confianca", "Segurança"], ["#duvidas", "Dúvidas"]];

/** Barra fixa. O cabo no topo mostra o progresso da leitura e o tema segue a seção sob a barra. */
export default function Nav() {
  const bar = useRef(null);
  const [theme, setTheme] = useState("light");
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.current.style.setProperty("--page", max > 0 ? (window.scrollY / max).toFixed(4) : 0);
      for (const el of document.querySelectorAll(".lp [data-theme]")) {
        const r = el.getBoundingClientRect();
        if (r.top <= 32 && r.bottom > 32) { setTheme(el.dataset.tone || el.dataset.theme); break; }
      }
    };
    const on = () => { raf ||= requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    // O tom de uma cena muda com a suavização, depois do último evento de scroll.
    const mo = new MutationObserver(on);
    document.querySelectorAll(".lp .scene").forEach((el) => mo.observe(el, { attributes: true, attributeFilter: ["data-tone"] }));
    return () => { cancelAnimationFrame(raf); mo.disconnect(); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, []);
  return (
    <header ref={bar} className="nav" data-nav={theme}>
      <div className="nav-cable" aria-hidden="true"><i /><b /></div>
      <a href="#topo" className="brand" aria-label="Emprio, início"><Logo /><span>emprio</span></a>
      <nav aria-label="Principal">{LINKS.map(([href, text]) => <a key={href} href={href}>{text}</a>)}</nav>
      <div className="nav-actions">
        <a href="/entrar" className="nav-login">Entrar</a>
        <a href="/entrar" className="btn btn-small">Começar grátis</a>
      </div>
    </header>
  );
}
