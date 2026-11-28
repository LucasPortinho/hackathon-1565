"use client";
import React, { useEffect, useState } from "react";
import Logo from "./Logo";

const LINKS = [["#pratica", "Na prática"], ["#confianca", "Segurança"], ["#planos", "Planos"], ["#duvidas", "Dúvidas"]];

/** Barra fixa: transparente no topo; com fundo e linha fina depois que a página rola. */
export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="nav" data-scrolled={scrolled}>
      <div className="nav-inner">
        <a href="#topo" className="brand" aria-label="Emprio, início"><Logo /><span>emprio</span></a>
        <nav aria-label="Principal">{LINKS.map(([href, text]) => <a key={href} href={href}>{text}</a>)}</nav>
        <div className="nav-actions">
          <a href="/entrar" className="nav-login">Entrar</a>
          <a href="/criar-conta" className="e-button e-button--sm">Começar grátis</a>
        </div>
      </div>
    </header>
  );
}
