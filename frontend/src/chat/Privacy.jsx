"use client";
// Aviso de privacidade (LGPD). Aparece no primeiro uso e sempre que o texto muda de versão.
// Sem o aceite, o servidor não manda nada ao modelo (403 PRIVACY_REQUIRED).
import React, { useEffect, useRef, useState } from "react";
import { acceptPrivacy } from "./api";

export default function Privacy({ notice, onAccepted }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const btn = useRef(null);
  useEffect(() => { btn.current?.focus(); }, []);
  const accept = async () => {
    setBusy(true); setErr("");
    try { await acceptPrivacy(notice.versao); onAccepted(notice.versao); } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <div className="privacy-backdrop">
      <div className="privacy" role="dialog" aria-modal="true" aria-labelledby="privacy-title">
        <h2 id="privacy-title">{notice.titulo}</h2>
        <ul>{notice.itens.map((t) => <li key={t}>{t}</li>)}</ul>
        {err ? <p className="privacy-err" role="alert">{err}</p> : null}
        <div className="privacy-actions">
          <a href="/entrar" className="btn ghost">Agora não</a>
          <button ref={btn} type="button" className="btn" onClick={accept} disabled={busy}>{busy ? "Salvando…" : "Entendi e concordo"}</button>
        </div>
        <p className="privacy-ver">Versão de {notice.versao.split("-").reverse().join("/")}. Você pode baixar ou apagar seus dados em Conta.</p>
      </div>
    </div>
  );
}
