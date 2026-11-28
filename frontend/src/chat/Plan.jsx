"use client";
// Plano da conta: a seção "Plano" de Conta (lista no estilo de Ajustes) e a janela de escolha com o checkout simulado.
// Sem pagamento nesta versão: escolher o Pro ativa na hora.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { cancelSubscription, getPlans, getSubscription, subscribe } from "./api";
import { Modal } from "./Records";
import { PLANS } from "./plans";
import "./plan.css";

const dataBr = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
const Check = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7" /></svg>
);
const Chevron = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
);

/** Barra de uso: "3 de 20". Sem limite, só o número. */
function Usage({ label, used, limit, unit }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const tone = limit && used >= limit ? "bad" : limit && pct >= 80 ? "warn" : "ok";
  return (
    <div className="ac-row pl-usage">
      <span>{label}</span>
      <span className="pl-usage-val">
        {limit ? (
          <span className="pl-meter" data-tone={tone} role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} aria-label={`${label}: ${used} de ${limit}`}>
            <i style={{ width: `${pct}%` }} />
          </span>
        ) : null}
        <span className="ac-value e-num">{limit ? `${used} de ${limit}` : `${used} ${unit} · sem limite`}</span>
      </span>
    </div>
  );
}

/**
 * Seção "Plano" de Conta. Carrega sozinha (GET /api/subscription e /api/plans).
 * onChanged(summary) avisa o pai quando o plano muda (para recarregar o que depende dele, como Finanças).
 * Abre direto no checkout do Pro quando a URL tem ?plano=pro (o botão "Assinar o Pro" da landing).
 */
export function PlanSection({ onChanged }) {
  const [sum, setSum] = useState(null);
  const [plans, setPlans] = useState(PLANS);
  const [error, setError] = useState("");
  const [picker, setPicker] = useState(null); // null | "list" | "pro" (checkout)
  const [canceling, setCanceling] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [s, p] = await Promise.all([getSubscription(), getPlans().catch(() => PLANS)]);
      setSum(s); setPlans(p?.length ? p : PLANS);
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("plano") !== "pro") return;
    setPicker("pro");
    url.searchParams.delete("plano");
    window.history.replaceState(null, "", url.pathname + (url.search || "") + url.hash);
  }, []);

  const changed = (s) => { setSum(s); onChanged?.(s); };
  const plano = sum?.plano;
  const pago = plano && plano.priceCents > 0;
  const uso = sum?.uso;

  return (
    <section className="ac-section" aria-label="Plano">
      <h2 className="ac-label">Plano</h2>
      <div className="ac-group">
        {error ? (
          <div className="ac-row"><span className="d-msg" data-tone="bad" role="alert">{error}</span><button type="button" className="ac-link" onClick={load}>Tentar de novo</button></div>
        ) : !sum ? (
          <div className="ac-row" aria-busy="true"><span>Plano</span><span className="ac-value">Carregando…</span></div>
        ) : (
          <>
            <div className="ac-row">
              <span>Plano atual</span>
              <span className="ac-value pl-current"><b>{plano.name}</b>{pago ? <span className="e-num"> · {plano.price} {plano.per}</span> : null}</span>
            </div>
            {sum.semLimites ? null : (
              <>
                <Usage label="Mensagens hoje" used={uso.mensagensHoje} limit={uso.mensagensPorDia} unit="mensagens" />
                <Usage label="Arquivos este mês" used={uso.arquivosNoMes} limit={uso.arquivosPorMes} unit={uso.arquivosNoMes === 1 ? "arquivo" : "arquivos"} />
              </>
            )}
            {pago && sum.assinatura?.renovaEm ? (
              <div className="ac-row"><span>Renova em</span><span className="ac-value e-num">{dataBr(sum.assinatura.renovaEm)} · sem cobrança</span></div>
            ) : null}
            <button type="button" className="ac-row ac-row-btn pl-row-btn" onClick={() => setPicker(pago ? "list" : "pro")}>
              <span>{pago ? "Ver planos" : "Conhecer o Pro"}</span><Chevron />
            </button>
            {pago ? <button type="button" className="ac-row ac-row-btn" data-tone="danger" onClick={() => setCanceling(true)}>Cancelar assinatura</button> : null}
          </>
        )}
      </div>
      <p className="ac-note">Nesta versão de demonstração, nenhum plano é cobrado.</p>

      <PlanPicker open={!!picker} start={picker === "pro" ? "pro" : null} onClose={() => setPicker(null)} plans={plans} current={plano?.slug} onChanged={changed} />
      <CancelModal open={canceling} onClose={() => setCanceling(false)} plano={plano} onChanged={changed} />
    </section>
  );
}

/**
 * Escolha de plano: dois cartões. Escolher o Pro mostra o checkout simulado; escolher o Grátis (estando no Pro) cancela.
 * start="pro" abre direto no checkout. onChanged(summary) recebe o novo estado da assinatura.
 */
export function PlanPicker({ open, onClose, plans = PLANS, current, start = null, onChanged }) {
  const [step, setStep] = useState("list"); // list | checkout | downgrade | done
  const [chosen, setChosen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Reinicia só quando o modal abre: mudar `current` depois de assinar não pode apagar a tela de "pronto".
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      setError(""); setBusy(false);
      const pro = plans.find((p) => p.slug === start);
      if (pro && pro.slug !== current) { setChosen(pro); setStep("checkout"); } else { setChosen(null); setStep("list"); }
    }
    wasOpen.current = open;
  }, [open, start, current, plans]);

  const pick = (p) => {
    setChosen(p); setError("");
    setStep(p.priceCents > 0 ? "checkout" : "downgrade");
  };
  const confirm = async () => {
    setBusy(true); setError("");
    try {
      const s = step === "downgrade" ? await cancelSubscription() : await subscribe(chosen.slug);
      onChanged?.(s); setStep("done"); setBusy(false);
    } catch (e) { setError(e.message); setBusy(false); }
  };

  if (step === "checkout" && chosen) {
    return (
      <Modal key="checkout" open={open} onClose={onClose} busy={busy} size="sm" title={`Assinar o ${chosen.name}`}
        footer={<>
          <button type="button" className="e-button e-button--quiet" onClick={() => setStep("list")} disabled={busy}>Voltar</button>
          <button type="button" className="e-button" onClick={confirm} disabled={busy}>{busy ? "Ativando…" : `Ativar o ${chosen.name}`}</button>
        </>}>
        <div className="pl-checkout">
          <div className="pl-checkout-line"><span>{chosen.name}</span><b className="e-num">{chosen.price}<small> {chosen.per}</small></b></div>
          <div className="pl-checkout-line pl-checkout-total"><span>Hoje você paga</span><b className="e-num">R$ 0,00</b></div>
          <p className="pl-free">Sem cobrança nesta versão de demonstração. Nenhum dado de pagamento é pedido, e o plano vale na hora.</p>
          <ul className="pl-feats">{chosen.features.filter((f) => !/^Tudo do/.test(f)).map((f) => <li key={f}><Check />{f}</li>)}</ul>
        </div>
        {error ? <p className="rec-error" role="alert">{error}</p> : null}
      </Modal>
    );
  }
  if (step === "downgrade") {
    return (
      <Modal key="downgrade" open={open} onClose={onClose} busy={busy} size="sm" title="Voltar para o Grátis?"
        footer={<>
          <button type="button" className="e-button e-button--quiet" onClick={() => setStep("list")} disabled={busy}>Voltar</button>
          <button type="button" className="e-button" onClick={confirm} disabled={busy}>{busy ? "Trocando…" : "Usar o Grátis"}</button>
        </>}>
        <p className="rec-text">A troca vale agora. Cobrança pronta, minutas e reserva na Selic deixam de aparecer, e os limites do Grátis voltam a contar. Seus dados continuam todos aqui.</p>
        {error ? <p className="rec-error" role="alert">{error}</p> : null}
      </Modal>
    );
  }
  if (step === "done") {
    const nome = chosen?.name ?? "Grátis";
    return (
      <Modal key="done" open={open} onClose={onClose} size="sm" title={`Você está no ${nome}`}
        footer={<button type="button" className="e-button" onClick={onClose}>Continuar</button>}>
        <p className="rec-text">{chosen?.priceCents ? "Tudo do Pro já está liberado na sua conta." : "Pronto. Você pode voltar ao Pro quando quiser."}</p>
      </Modal>
    );
  }
  return (
    <Modal key="list" open={open} onClose={onClose} size="lg" title="Escolha seu plano" description="Troque quando quiser. Nesta versão de demonstração, nada é cobrado.">
      <div className="pl-cards">
        {plans.map((p) => {
          const atual = p.slug === current;
          return (
            <article key={p.slug} className="pl-card" data-plan={p.slug} data-current={atual || undefined} aria-labelledby={`pl-${p.slug}`}>
              <header>
                <h3 id={`pl-${p.slug}`}>{p.name}{atual ? <span className="pl-badge">Seu plano</span> : null}</h3>
                <p className="pl-lead">{p.lead}</p>
              </header>
              <p className="pl-price"><b className="e-num">{p.price}</b><span>{p.per}</span></p>
              <ul className="pl-feats">{p.features.map((f) => <li key={f}><Check />{f}</li>)}</ul>
              <button type="button" className={"e-button e-button--block " + (atual ? "e-button--quiet" : p.priceCents > 0 ? "e-button--brand" : "e-button--quiet")}
                disabled={atual} onClick={() => pick(p)}>
                {atual ? "Plano atual" : p.priceCents > 0 ? `Assinar o ${p.name}` : `Usar o ${p.name}`}
              </button>
            </article>
          );
        })}
      </div>
    </Modal>
  );
}

/** Cancelar a assinatura: confirma e volta ao Grátis na hora. */
function CancelModal({ open, onClose, plano, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (open) { setBusy(false); setError(""); } }, [open]);
  const go = async () => {
    setBusy(true); setError("");
    try { onChanged?.(await cancelSubscription()); onClose(); } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} busy={busy} size="sm" title={`Cancelar o ${plano?.name ?? "plano"}?`} initialFocus=".e-button--quiet"
      footer={<>
        <button type="button" className="e-button e-button--quiet" onClick={onClose} disabled={busy}>Manter o {plano?.name ?? "plano"}</button>
        <button type="button" className="e-button rec-danger" onClick={go} disabled={busy}>{busy ? "Cancelando…" : "Cancelar assinatura"}</button>
      </>}>
      <p className="rec-text">Você volta para o Grátis agora mesmo. Seus dados continuam aqui, e dá para assinar de novo quando quiser.</p>
      {error ? <p className="rec-error" role="alert">{error}</p> : null}
    </Modal>
  );
}
