"use client";
import { useRef, useState } from "react";
import Logo from "../design/Logo";
import "./login.css";

/* Moldura das telas de acesso (entrar, criar conta, senha): promessa e o Rio à esquerda,
   formulário à direita. Mesma linguagem da landing. */

const EYE = "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6";
const EYE_OFF = "M10.7 5.1A9.9 9.9 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18";
export const Arrow = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const Icon = ({ d }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

export function AuthShell({ children }) {
  return (
    <div className="lg">
      <aside className="lg-side">
        <a href="/" className="lg-brand"><Logo size={30} /><span>emprio</span></a>
        <div className="lg-pitch">
          <h2>Menos burocracia.<br /><em>Mais tempo</em> pro seu trabalho.</h2>
          <p>O assistente do MEI carioca: DAS, notas, cobranças e o teto do ano numa conversa.</p>
        </div>
        <figure className="lg-frame">
          <img src="/img/image.png" alt="" aria-hidden="true" />
          <figcaption>Feito no Rio de Janeiro</figcaption>
        </figure>
        <nav className="lg-links" aria-label="Conhecer o Emprio">
          <a href="/#duvidas" className="e-button e-button--quiet e-button--sm">Dúvidas<Arrow /></a>
          <a href="/#pratica" className="e-button e-button--quiet e-button--sm">Na prática<Arrow /></a>
        </nav>
      </aside>
      <main className="lg-main">
        <div className="lg-panel">
          <a href="/" className="lg-brand lg-brand-mobile"><Logo size={30} /><span>emprio</span></a>
          {children}
        </div>
      </main>
    </div>
  );
}

export function ErrorLine({ id = "lg-error", children }) {
  return (
    <p id={id} className="lg-error" role="alert">
      {children ? <><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>{children}</> : null}
    </p>
  );
}

export function SubmitButton({ loading, children, busyText }) {
  return (
    <button type="submit" className="e-button e-button--lg e-button--block lg-submit" disabled={loading}>
      {loading ? <><span className="lg-spin" aria-hidden="true" />{busyText}</> : children}
    </button>
  );
}

/** Campo de senha com o olho para mostrar/ocultar, mantendo o foco no campo. */
export function PasswordField({ id, label, value, onChange, inputRef, autoComplete = "current-password", placeholder = "Sua senha", invalid, describedBy, disabled, hint }) {
  const [show, setShow] = useState(false);
  const own = useRef(null);
  const ref = inputRef ?? own;
  const toggle = () => {
    setShow((s) => !s);
    requestAnimationFrame(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
  };
  return (
    <div className="lg-field">
      <label htmlFor={id}>{label}</label>
      <div className="lg-pw">
        <input ref={ref} id={id} type={show ? "text" : "password"} autoComplete={autoComplete} placeholder={placeholder} value={value} onChange={onChange}
          aria-invalid={invalid ? true : undefined} aria-describedby={[describedBy, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined} disabled={disabled} />
        <button type="button" className="lg-eye" onClick={toggle} aria-pressed={show} aria-controls={id} aria-label={show ? "Ocultar senha" : "Mostrar senha"} title={show ? "Ocultar senha" : "Mostrar senha"}>
          <Icon d={show ? EYE_OFF : EYE} />
        </button>
      </div>
      {hint ? <span id={`${id}-hint`} className="lg-hint">{hint}</span> : null}
    </div>
  );
}

/** Só aceita caminhos internos ("/algo"), nunca "//host" ou URLs absolutas. */
export function safeNext(fallback = "/app") {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  // Resolve contra a própria origem: "/\\evil.com" e afins viram outro host e são recusados.
  try {
    const u = new URL(next, window.location.origin);
    return u.origin === window.location.origin ? u.pathname + u.search + u.hash : fallback;
  } catch { return fallback; }
}
