"use client";
// Plano da conta: a seção "Plano" de Conta (lista no estilo de Ajustes) e a janela de escolha com o checkout simulado.
// Sem pagamento nesta versão: escolher o Pro ativa na hora.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { buyPack, cancelSubscription, getPlans, getSubscription, getUso, subscribe } from "./api";
import { Modal } from "./Records";
import { PACOTE, PLANS } from "./plans";
import "./plan.css";

const dataBr = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
const Check = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7" /></svg>
);
const Chevron = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
);

const diaMes = (dia) => (dia ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}` : "");

/** Barra de uso: "3 de 20". Sem limite, só o número. `note` vai depois do número ("· renova seg., 30/11"). */
function Usage({ label, used, limit, unit, note }) {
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
        <span className="ac-value e-num">{limit ? `${used} de ${limit}` : `${used} ${unit} · sem limite`}{note ? <span className="pl-note"> · {note}</span> : null}</span>
      </span>
    </div>
  );
}

/** Perguntas por semana nas últimas 8 semanas: barras pequenas, a atual em destaque. */
function WeeksChart({ semanas }) {
  const max = Math.max(1, ...semanas.map((w) => w.perguntas));
  const total = semanas.reduce((a, w) => a + w.perguntas, 0);
  return (
    <div className="ac-row pl-chart-row">
      <span>Perguntas por semana</span>
      <span className="pl-chart" role="img" aria-label={`Perguntas nas últimas 8 semanas: ${semanas.map((w) => w.perguntas).join(", ")}. Total ${total}.`}>
        {semanas.map((w, i) => (
          <i key={w.semana} data-now={i === semanas.length - 1 || undefined} title={`Semana de ${diaMes(w.semana)}: ${w.perguntas}`} style={{ height: `${Math.max(w.perguntas ? 12 : 4, Math.round((w.perguntas / max) * 100))}%` }} />
        ))}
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
  const [uso, setUso] = useState(null); // GET /api/uso
  const [pack, setPack] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [s, p, u] = await Promise.all([getSubscription(), getPlans().catch(() => PLANS), getUso().catch(() => null)]);
      setSum(s); setPlans(p?.length ? p : PLANS); setUso(u);
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const alvo = url.searchParams.get("plano") === "pro" ? "pro" : url.searchParams.get("pacote") ? "pacote" : null;
    if (!alvo) return;
    if (alvo === "pro") setPicker("pro"); else setPack(true);
    url.searchParams.delete("plano"); url.searchParams.delete("pacote");
    window.history.replaceState(null, "", url.pathname + (url.search || "") + url.hash);
  }, []);

  const changed = (s) => { setSum(s); onChanged?.(s); getUso().then(setUso).catch(() => {}); };
  const plano = sum?.plano;
  const pago = plano && plano.priceCents > 0;
  const q = uso?.perguntas;
  const perto = q && ((q.mes.percentual ?? 0) >= 80 || (q.semana.percentual ?? 0) >= 100 || (q.dia.limite && q.dia.usadas >= q.dia.limite));
  const extras = q?.extras;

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
            {sum.semLimites || !q ? null : (
              <>
                <Usage label="Perguntas este mês" used={q.mes.usadas} limit={q.mes.limite} unit="perguntas" note={`renova ${q.mes.renovaTexto}`} />
                <Usage label="Esta semana" used={q.semana.usadas} limit={q.semana.limite} unit="perguntas" note={`renova seg., ${diaMes(q.semana.renovaDia)}`} />
                <Usage label="Arquivos com IA" used={uso.arquivos.usados} limit={uso.arquivos.limite} unit={uso.arquivos.usados === 1 ? "arquivo" : "arquivos"} />
                {extras?.comprados > 0 ? (
                  <div className="ac-row"><span>Perguntas extras</span><span className="ac-value e-num">{extras.disponiveis} restantes · valem até o fim do mês</span></div>
                ) : null}
                <WeeksChart semanas={uso.semanas} />
              </>
            )}
            {pago && sum.assinatura?.renovaEm ? (
              <div className="ac-row"><span>Renova em</span><span className="ac-value e-num">{dataBr(sum.assinatura.renovaEm)} · sem cobrança</span></div>
            ) : null}
            <button type="button" className="ac-row ac-row-btn pl-row-btn" onClick={() => setPicker(pago ? "list" : "pro")}>
              <span>{pago ? "Ver planos" : "Conhecer o Pro"}</span><Chevron />
            </button>
            {q && !sum.semLimites && (perto || extras?.comprados > 0) ? (
              <button type="button" className="ac-row ac-row-btn pl-row-btn" onClick={() => setPack(true)}>
                <span>{pago ? "Comprar pacote" : "Ou comprar um pacote"} de {PACOTE.quantidade} perguntas <span className="e-num">— {PACOTE.preco}</span></span><Chevron />
              </button>
            ) : null}
            {pago ? <button type="button" className="ac-row ac-row-btn" data-tone="danger" onClick={() => setCanceling(true)}>Cancelar assinatura</button> : null}
          </>
        )}
      </div>
      <p className="ac-note">Nesta versão de demonstração, nenhum plano é cobrado.</p>

      <PlanPicker open={!!picker} start={picker === "pro" ? "pro" : null} onClose={() => setPicker(null)} plans={plans} current={plano?.slug} onChanged={changed} />
      <PackModal open={pack} onClose={() => setPack(false)} onBought={(u) => { setUso(u); }} />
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
  const [ciclo, setCiclo] = useState(current === "pro_anual" ? "ano" : "mes"); // Pro mensal ou anual
  // Reinicia só quando o modal abre: mudar `current` depois de assinar não pode apagar a tela de "pronto".
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      setError(""); setBusy(false);
      setCiclo(current === "pro_anual" ? "ano" : "mes");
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
        {plans.filter((p) => p.slug !== "pro_anual").map((base) => {
          const anual = base.slug === "pro" ? plans.find((x) => x.slug === "pro_anual") : null;
          const p = anual && ciclo === "ano" ? anual : base;
          const atual = p.slug === current;
          return (
            <article key={base.slug} className="pl-card" data-plan={base.slug} data-current={atual || undefined} aria-labelledby={`pl-${p.slug}`}>
              <header>
                <h3 id={`pl-${p.slug}`}>{base.name}{atual ? <span className="pl-badge">Seu plano</span> : null}</h3>
                <p className="pl-lead">{p.lead}</p>
              </header>
              {anual ? (
                <div className="pl-cycle" role="group" aria-label="Cobrança do Pro">
                  <button type="button" aria-pressed={ciclo === "mes"} onClick={() => setCiclo("mes")}>Mensal</button>
                  <button type="button" aria-pressed={ciclo === "ano"} onClick={() => setCiclo("ano")}>Anual</button>
                </div>
              ) : null}
              <p className="pl-price"><b className="e-num">{p.price}</b><span>{p.per}</span>{p.slug === "pro_anual" ? <em className="pl-save">2 meses grátis</em> : null}</p>
              <ul className="pl-feats">{p.features.map((f) => <li key={f}><Check />{f}</li>)}</ul>
              <button type="button" className={"e-button e-button--block " + (atual ? "e-button--quiet" : p.priceCents > 0 ? "e-button--brand" : "e-button--quiet")}
                disabled={atual} onClick={() => pick(p)}>
                {atual ? "Plano atual" : p.priceCents > 0 ? (current && current !== "gratis" ? `Mudar para o ${p.name}` : `Assinar o ${p.name}`) : `Usar o ${p.name}`}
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

/** Pacote avulso: 200 perguntas extras até o fim do mês, no mesmo checkout simulado. */
function PackModal({ open, onClose, onBought }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => { if (open) { setBusy(false); setError(""); setDone(false); } }, [open]);
  const go = async () => {
    setBusy(true); setError("");
    try { onBought?.(await buyPack()); setDone(true); setBusy(false); } catch (e) { setError(e.message); setBusy(false); }
  };
  if (done) {
    return (
      <Modal key="done" open={open} onClose={onClose} size="sm" title="Pacote ativado" footer={<button type="button" className="e-button" onClick={onClose}>Continuar</button>}>
        <p className="rec-text">Suas {PACOTE.quantidade} perguntas extras já valem, até o fim do mês. Elas entram depois da cota do seu plano e passam por cima do limite da semana.</p>
      </Modal>
    );
  }
  return (
    <Modal key="buy" open={open} onClose={onClose} busy={busy} size="sm" title={`Pacote de ${PACOTE.quantidade} perguntas`}
      footer={<>
        <button type="button" className="e-button e-button--quiet" onClick={onClose} disabled={busy}>Agora não</button>
        <button type="button" className="e-button" onClick={go} disabled={busy}>{busy ? "Ativando…" : "Ativar o pacote"}</button>
      </>}>
      <div className="pl-checkout">
        <div className="pl-checkout-line"><span>{PACOTE.quantidade} perguntas extras</span><b className="e-num">{PACOTE.preco}</b></div>
        <div className="pl-checkout-line pl-checkout-total"><span>Hoje você paga</span><b className="e-num">R$ 0,00</b></div>
        <p className="pl-free">Sem cobrança nesta versão de demonstração. As perguntas valem até o fim do mês, depois da cota do plano, e passam por cima do limite semanal.</p>
      </div>
      {error ? <p className="rec-error" role="alert">{error}</p> : null}
    </Modal>
  );
}
