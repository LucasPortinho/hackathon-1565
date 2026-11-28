"use client";
import { useEffect, useRef, useState } from "react";
import Logo from "../design/Logo";
import { completeOnboarding, getMe, lookupCnpj, skipOnboarding } from "./api";
import { Arrow, ErrorLine } from "./AuthShell";
import "./onboarding.css";

const digits = (s) => s.replace(/\D/g, "").slice(0, 14);
const maskCnpj = (d) => d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
const dataBr = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");
const ATIVIDADES = [
  ["SERVICOS", "Serviços", "Você presta serviço: conserto, beleza, aulas, obras"],
  ["COMERCIO_INDUSTRIA", "Comércio ou indústria", "Você vende ou fabrica produtos"],
  ["AMBOS", "Os dois", "Vende produtos e também presta serviço"],
];

/** Boas-vindas: o CNPJ preenche o perfil do MEI. A pessoa confere antes de salvar. */
export default function Onboarding() {
  const [me, setMe] = useState(null);
  const [cnpj, setCnpj] = useState("");
  const [found, setFound] = useState(null);
  const [outside, setOutside] = useState(false);
  const [atividade, setAtividade] = useState("SERVICOS");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    getMe().then((r) => {
      if (r.needsOnboarding === false) { window.location.replace("/app"); return; }
      setMe(r.user);
    }).catch(() => window.location.replace("/entrar?next=%2Fboas-vindas"));
  }, []);

  const next = () => {
    const plano = new URLSearchParams(window.location.search).get("plano");
    window.location.assign(plano === "pro" ? "/app?tela=conta&plano=pro" : "/app");
  };

  async function search(e) {
    e.preventDefault();
    if (busy) return;
    const d = digits(cnpj);
    if (d.length !== 14) { setError("O CNPJ tem 14 números."); inputRef.current?.focus(); return; }
    setError(""); setBusy("search"); setOutside(false);
    try {
      const r = await lookupCnpj(d);
      setFound(r);
      if (r.cnaePrincipal?.codigo?.startsWith("47")) setAtividade("COMERCIO_INDUSTRIA");
    } catch (err) {
      if (err.code === "FORA_DO_RIO") { setFound(err.data); setOutside(true); }
      else setError(err.code === "CNPJ_NOT_FOUND" ? "Não achamos esse CNPJ. Confira os números."
        : err.code === "LOOKUP_UNAVAILABLE" ? "A consulta do CNPJ está fora do ar agora. Tente de novo em instantes ou preencha depois."
        : err.message);
    } finally { setBusy(""); }
  }

  async function confirm() {
    setBusy("save"); setError("");
    try { await completeOnboarding({ cnpj: digits(cnpj), tipoAtividade: atividade }); next(); }
    catch (err) { setError(err.message); setBusy(""); }
  }
  async function later() {
    setBusy("skip"); setError("");
    try { await skipOnboarding(); next(); } catch (err) { setError(err.message); setBusy(""); }
  }

  if (!me) return <div className="ob" aria-busy="true" />;
  const first = (me.nome ?? me.name)?.split(" ")[0];
  return (
    <div className="ob">
      <header className="ob-top"><a href="/" className="ob-brand"><Logo size={28} /><span>emprio</span></a></header>
      <main className="ob-main">
        <div className="ob-panel">
          <p className="ob-step">Último passo</p>
          <h1>Bem-vindo{first ? `, ${first}` : ""}.<br />Qual é o CNPJ do seu MEI?</h1>
          <p className="ob-sub">Com ele, o Emprio busca os dados da sua empresa na Receita e já calcula seu DAS e o teto do ano. Você confere tudo antes de salvar.</p>

          {!found ? (
            <form className="ob-form" onSubmit={search} noValidate aria-busy={busy === "search"}>
              <label htmlFor="ob-cnpj">CNPJ</label>
              <div className="ob-row">
                <input ref={inputRef} id="ob-cnpj" className="e-input ob-cnpj" inputMode="numeric" autoComplete="off" autoFocus placeholder="00.000.000/0000-00"
                  value={maskCnpj(digits(cnpj))} onChange={(e) => { setCnpj(e.target.value); if (error) setError(""); }}
                  aria-invalid={error ? true : undefined} aria-describedby={error ? "lg-error" : undefined} disabled={busy === "search"} />
                <button type="submit" className="e-button e-button--lg" disabled={busy === "search"}>{busy === "search" ? "Buscando…" : <>Buscar<Arrow /></>}</button>
              </div>
              <ErrorLine>{error}</ErrorLine>
            </form>
          ) : (
            <section className="ob-found" aria-label="Dados encontrados">
              <dl>
                <div><dt>Razão social</dt><dd>{found.razaoSocial}</dd></div>
                <div><dt>CNPJ</dt><dd className="e-num">{maskCnpj(digits(found.cnpj ?? cnpj))}</dd></div>
                <div><dt>Atividade principal</dt><dd>{found.cnaePrincipal ? `${found.cnaePrincipal.codigo} · ${found.cnaePrincipal.descricao}` : "—"}</dd></div>
                <div><dt>Aberto em</dt><dd className="e-num">{dataBr(found.abertura)}</dd></div>
                <div><dt>Cidade</dt><dd>{found.municipio}{found.uf ? ` · ${found.uf}` : ""}</dd></div>
                <div><dt>Optante pelo MEI</dt><dd>{found.simei === true ? "Sim" : found.simei === false ? "Não consta" : "Não informado"}</dd></div>
              </dl>

              {outside ? (
                <div className="ob-note" data-tone="warn" role="alert">
                  <b>Por enquanto, o Emprio atende só o Rio de Janeiro.</b>
                  <span>As regras de nota e ISS mudam de cidade para cidade. Você pode entrar e usar o assistente para dúvidas gerais.</span>
                </div>
              ) : (
                <fieldset className="ob-kind">
                  <legend>O que você faz no dia a dia?</legend>
                  {ATIVIDADES.map(([v, t, d]) => (
                    <label key={v} className="ob-option" data-on={atividade === v || undefined}>
                      <input type="radio" name="atividade" value={v} checked={atividade === v} onChange={() => setAtividade(v)} />
                      <span><b>{t}</b><span>{d}</span></span>
                    </label>
                  ))}
                </fieldset>
              )}
              {found.simei === false && !outside ? <p className="ob-hint">A Receita não mostra este CNPJ como MEI. Se ele for de outro regime, alguns cálculos podem não valer.</p> : null}

              <ErrorLine>{error}</ErrorLine>
              <div className="ob-actions">
                {outside ? null : <button type="button" className="e-button e-button--lg" onClick={confirm} disabled={!!busy}>{busy === "save" ? "Salvando…" : <>Está certo, continuar<Arrow /></>}</button>}
                <button type="button" className="e-button e-button--lg e-button--quiet" onClick={() => { setFound(null); setOutside(false); setError(""); }} disabled={!!busy}>Usar outro CNPJ</button>
              </div>
            </section>
          )}

          <button type="button" className="ob-later" onClick={later} disabled={!!busy}>{busy === "skip" ? "Um instante…" : "Ainda não tenho CNPJ. Fazer depois"}</button>
        </div>
      </main>
    </div>
  );
}
