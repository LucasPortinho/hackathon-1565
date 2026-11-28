"use client";
// Painel, Finanças e Conta do /app. Tudo vem da API; nada aqui é inventado.
import React, { useCallback, useEffect, useState } from "react";
import "./dashboard.css";
import { brl, pct } from "./Answer";
import {
  deleteAccount, deleteAllConversations, deleteClient, deleteRecord, dismissAlerta, downloadJson, exportAccount, getAlertas, getAudit, getDasList, markDasPaid, unmarkDasPaid, getClients, getCobranca, getDas, getLedger, getLimit, getProfile, getRuns, getSelic,
  getSettings, logout, markNotaPaid, updateProfile, updateSettings,
} from "./api";
import { ClientModal, ConfirmDelete, DespesaModal, NotaModal } from "./Records";
import { PlanSection } from "./Plan";

const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** Hoje em São Paulo (AAAA-MM-DD). */
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const nowOf = (settings) => settings?.demoNow || today();
const dia = (iso) => `${Number(iso.slice(8, 10))} ${MES[Number(iso.slice(5, 7)) - 1].slice(0, 3)}`;
// Cores das situações vêm dos tokens (design/tokens.css).
const LEVEL = {
  OK: ["Com folga", "var(--e-ok)"], ATENCAO: ["Atenção", "var(--e-warn)"], CRITICO: ["Risco crítico", "var(--e-danger)"],
  EXCEDIDO_ATE_20: ["Acima do teto", "var(--e-danger)"], EXCEDIDO_ACIMA_20: ["Mais de 20% acima do teto", "var(--e-danger)"],
};
const level = (k) => LEVEL[k] ?? [k, "var(--e-ink)"];
const RUN_KIND = {
  ESPELHO_NFSE: "Espelho da NFS-e", PETICAO_ADMINISTRATIVA: "Minuta de contestação", PLANO_REGULARIZACAO_DAS: "Plano para o DAS",
  ALERTA_VEDACAO: "Alerta de atividade vedada", REGISTRO_DESPESA: "Despesa",
};
// [rótulo, tom do .d-chip]
const runStatus = (r) => r.confirmedAt ? ["Registrado por você", "ok"]
  : r.status === "COMPLETED" ? ["Esperando sua confirmação", "brand"]
  : r.status === "NEEDS_REVIEW" ? ["Para revisar", "warn"]
  : r.status === "HARD_STOP" ? ["Barrado na conferência", "danger"] : ["Não concluído", "muted"];
const Pencil = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" /></svg>;
const Trash = () => <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>;
const ATIVIDADE = { SERVICOS: "Serviços", COMERCIO_INDUSTRIA: "Comércio e indústria", AMBOS: "Comércio e serviços" };

/** Selic e reserva são do Pro: no Grátis, a tela recebe { bloqueado } em vez de quebrar. */
const getSelicSafe = () => getSelic().catch((e) => (e.code === "PLAN_REQUIRED" ? { bloqueado: true, mensagem: e.message } : Promise.reject(e)));
/** "Selic de 14,25% (Banco Central, 5/11)" */
function selicLabel(t) {
  if (!t) return "";
  const p = (t.anual * 100).toFixed(2).replace(".", ",") + "%";
  if (t.escolhida) return `Selic de ${p} (escolhida por você)`;
  const quando = t.data ? `, ${Number(t.data.slice(8, 10))}/${Number(t.data.slice(5, 7))}` : "";
  return `Selic de ${p} (${t.fonte}${quando})`;
}

/* Cache em memória por tela: ao voltar para uma tela, ela aparece na hora com o último
   resultado e se atualiza em segundo plano (stale-while-revalidate). */
const cache = new Map();
const inflight = new Map();
function fetchInto(load) {
  if (inflight.has(load)) return inflight.get(load);
  const p = load().then((data) => { cache.set(load, data); return data; }).finally(() => inflight.delete(load));
  inflight.set(load, p);
  return p;
}

/** Depois de mudar algo que aparece em várias telas (plano, registros), as outras recarregam do zero. */
export function invalidatePanels() { cache.clear(); }

/** Carrega um conjunto de chamadas e devolve dados, erro e um jeito de recarregar. */
function useLoad(load) {
  const [state, setState] = useState(() => ({ data: cache.get(load) ?? null, error: null }));
  const reload = useCallback(() => {
    fetchInto(load).then((data) => setState({ data, error: null })).catch((error) => setState((s) => ({ data: s.data, error })));
  }, [load]);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

function Loading({ n = 4 }) {
  return <div className="d-grid" aria-busy="true" aria-label="Carregando">{Array.from({ length: n }, (_, i) => <div key={i} className={"d-skel " + (i % 3 === 0 ? "d-s7" : "d-s5")} />)}</div>;
}
function Failure({ error, retry }) {
  return <div className="d-fail" role="alert"><span>{error.message}</span><button type="button" className="e-btn e-tile d-btn d-btn-sec" onClick={retry}>Tentar de novo</button></div>;
}
function Shell({ children }) {
  return <div className="d-scroll"><div className="d-wrap e-view">{children}</div></div>;
}

function Ring({ pct: p, tone, size = 150, label = "do teto" }) {
  const c = 2 * Math.PI * 40;
  return (
    <div className="d-ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${Math.round(p)}% ${label}`}>
        <circle className="d-ring-track" cx="50" cy="50" r="40" />
        <circle className="d-ring-val" cx="50" cy="50" r="40" style={{ stroke: tone }} strokeDasharray={`${(Math.min(100, p) / 100) * c} ${c}`} transform="rotate(-90 50 50)" />
      </svg>
      <span aria-hidden="true"><b style={{ fontSize: Math.round(size * 0.2) }}>{Math.round(p)}%</b>{label ? <small>{label}</small> : null}</span>
    </div>
  );
}

function LimitBar({ limit }) {
  const [, tone] = level(limit.level);
  return (
    <div className="d-bar">
      <div><i className="e-fill" style={{ width: `${Math.min(100, limit.pctBps / 100)}%`, background: tone }} /></div>
      {[80, 95].map((m) => <React.Fragment key={m}><b style={{ left: `${m}%` }} /><small style={{ left: `${m}%` }}>{m}%</small></React.Fragment>)}
    </div>
  );
}

/** Mensagem de cobrança pronta (texto do backend). Nada é enviado: a pessoa abre o WhatsApp. */
function Cobranca({ clientKey, onPaid }) {
  const [c, setC] = useState(null);
  const [err, setErr] = useState("");
  const [paying, setPaying] = useState(false);
  useEffect(() => { getCobranca(clientKey).then(setC).catch((e) => setErr(e.message)); }, [clientKey]);
  if (err) return <div className="d-cobranca"><span className="d-msg" data-tone="bad">{err}</span></div>;
  if (!c) return <div className="d-cobranca" aria-busy="true"><span className="d-muted">Preparando a mensagem…</span></div>;
  const pay = async () => {
    if (!c.nota) return;
    setPaying(true);
    try { await markNotaPaid(c.nota.id); onPaid(); } catch (e) { setErr(e.message); setPaying(false); }
  };
  return (
    <div className="d-cobranca">
      <p>{c.texto}</p>
      <div className="d-actions">
        <a className="e-btn e-pri d-btn" href={c.waLink} target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a>
        {c.nota ? <button type="button" className="e-btn e-sec d-btn d-btn-sec" disabled={paying} onClick={pay}>{paying ? "Marcando…" : "Já recebi"}</button> : null}
      </div>
    </div>
  );
}

function DasPass({ das, settings, onAsk }) {
  const now = nowOf(settings);
  const m = Number(now.slice(5, 7)) - 1;
  const vence = MES[(m + 1) % 12];
  return (
    <section className="d-pass d-s7" aria-label={`DAS de ${MES[m]}`}>
      <div className="d-pass-top"><h2>DAS de {MES[m]}</h2><span className="d-pass-chip">Vence 20 de {vence}</span></div>
      <span className="d-big">{brl(das.valor)}</span>
      <span className="d-pass-sub">Valor fixo do mês · {ATIVIDADE[das.tipoAtividade] ?? das.tipoAtividade}. Nele já vão o INSS e o imposto da sua atividade.</span>
      <div className="d-pass-foot">
        <button type="button" className="e-btn e-sec d-btn d-btn-sec" onClick={() => onAsk("Quanto é o DAS?")}>Perguntar no chat</button>
      </div>
    </section>
  );
}

function Runs({ runs }) {
  if (!runs.length) return <p className="d-empty">Nada registrado ainda. O que você confirmar no chat aparece aqui.</p>;
  return (
    <div className="d-list">
      {runs.map((r) => {
        const [lab, tone] = runStatus(r);
        const when = new Date(r.confirmedAt ?? r.createdAt).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
        return (
          <details key={r.id} className="d-row d-run">
            <summary>
              <span className="d-row-text"><span>{RUN_KIND[r.deliverable?.kind] ?? "Pedido ao assistente"}</span><span>{when}</span></span>
              <span className="d-chip" data-tone={tone}>{lab}</span>
            </summary>
            {r.deliverable?.textoCopiavel ? <pre className="d-pre">{r.deliverable.textoCopiavel}</pre> : null}
          </details>
        );
      })}
    </div>
  );
}

/* ───────────── Painel ───────────── */
const loadPainel = () => Promise.all([getLimit(), getDas(), getLedger(), getClients(), getSettings(), getRuns(6), getAlertas(), getSelicSafe()]);

const NIVEL = { ALTO: "var(--e-danger)", MEDIO: "var(--e-warn)", INFO: "var(--e-faint)" };

/** Pendências do dia (DAS, teto, cobranças, prazos). O texto vem do servidor; cada uma tem uma ação. */
function Pendencias({ alertas, onAsk, onCobrar, reload }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  if (!alertas.length) return null;
  const act = async (a) => {
    const x = a.acao;
    if (x.tipo === "PERGUNTAR") return onAsk(x.texto);
    if (x.tipo === "COBRAR") return onCobrar(x.clienteKey);
    setBusy(a.chave); setErr("");
    try { await markDasPaid(x.competencia); reload(); } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  const dismiss = async (a) => {
    setBusy(a.chave); setErr("");
    try { await dismissAlerta(a.chave); reload(); } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  return (
    <section className="d-card d-s12 d-attn" aria-label="Pendências">
      <div className="d-card-head"><h2>Para resolver <span className="d-count d-num">{alertas.length}</span></h2></div>
      {err ? <span className="d-msg" data-tone="bad" role="alert">{err}</span> : null}
      <div className="d-list">
        {alertas.slice(0, 5).map((a) => (
          <div className="d-row" key={a.chave}>
            <span className="d-dot" style={{ background: NIVEL[a.nivel] }} aria-hidden="true" />
            <span className="d-row-text"><span>{a.titulo}</span><span>{a.texto}</span></span>
            <span className="d-actions d-actions-end">
              {a.acao ? <button type="button" className="e-btn e-pri d-btn" disabled={busy === a.chave} onClick={() => act(a)}>{busy === a.chave ? "Salvando…" : a.acao.rotulo}</button> : null}
              <button type="button" className="e-btn e-tile d-btn d-btn-sec" disabled={busy === a.chave} onClick={() => dismiss(a)} aria-label={`Dispensar: ${a.titulo}`}>Já sei</button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Conta nova, sem nada registrado: o primeiro passo, com os botões que abrem os cadastros. */
function Welcome({ onNew, onAsk }) {
  return (
    <section className="d-card d-s12 d-welcome" aria-labelledby="d-welcome-title">
      <div className="d-welcome-text">
        <h2 id="d-welcome-title">Registre sua primeira nota</h2>
        <span className="d-note">Com as suas notas, o Emprio acompanha o teto do MEI, avisa do DAS e mostra quem está devendo. Você também pode mandar a foto de uma nota ou recibo no chat.</span>
      </div>
      <div className="d-actions">
        <button type="button" className="e-btn e-pri d-btn" onClick={() => onNew("nota")}>Lançar nota</button>
        <button type="button" className="e-btn e-tile d-btn d-btn-sec" onClick={() => onNew("despesa")}>Nova despesa</button>
        <button type="button" className="e-btn e-tile d-btn d-btn-sec" onClick={() => onNew("cliente")}>Novo cliente</button>
        <button type="button" className="d-link" onClick={() => onAsk("Como funciona o teto do MEI?")}>Perguntar no chat</button>
      </div>
    </section>
  );
}

/** As três janelas de cadastro, abertas por tipo. Depois de salvar, recarrega a tela e esquece o cache das outras. */
function NewRecord({ kind, clients, onClose, onSaved }) {
  const saved = () => { invalidatePanels(); onSaved(); };
  return (
    <>
      <NotaModal open={kind === "nota"} onClose={onClose} clients={clients} onSaved={saved} />
      <DespesaModal open={kind === "despesa"} onClose={onClose} onSaved={saved} />
      <ClientModal open={kind === "cliente"} onClose={onClose} onSaved={saved} />
    </>
  );
}

export function Painel({ onAsk, go }) {
  const { data, error, reload } = useLoad(loadPainel);
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(null);
  if (!data) return <Shell>{error ? <Failure error={error} retry={reload} /> : <Loading />}</Shell>;
  const [limit, das, ledger, clients, settings, runs, alertas, selic] = data;
  const now = nowOf(settings);
  const [lvName, tone] = level(limit.level);
  const mes = now.slice(0, 7);
  const notasMes = ledger.notas.filter((n) => n.dataEmissao.startsWith(mes));
  const despesasMes = ledger.despesas.filter((d) => d.data.startsWith(mes));
  const sum = (xs) => xs.reduce((t, x) => t + Number(x.valor), 0);
  const emAberto = ledger.notas.filter((n) => !n.pago);
  const vencidas = emAberto.filter((n) => n.vencimento < now);
  const [projName] = level(limit.projecaoLevel);
  const late = clients.filter((c) => c.status === "ATRASADO");
  const upcoming = ledger.notas.filter((n) => !n.pago && n.vencimento >= now).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const paid = () => { setOpen(null); reload(); };
  const vazio = !ledger.notas.length && !ledger.despesas.length && !clients.length;
  return (
    <Shell>
      {error ? <Failure error={error} retry={reload} /> : null}
      <div className="d-grid">
        {vazio ? <Welcome onNew={setCreating} onAsk={onAsk} /> : null}
        <Pendencias alertas={alertas} onAsk={onAsk} onCobrar={setOpen} reload={reload} />
        <DasPass das={das} settings={settings} onAsk={onAsk} />
        <section className="d-card d-s5 d-teto">
          <Ring pct={limit.pctBps / 100} tone={tone} size={132} />
          <div className="d-teto-text">
            <span className="d-level" style={{ color: tone }}>{lvName}</span>
            <h2>Teto do MEI em {limit.ano}</h2>
            <span className="d-mid">{brl(limit.acumulado)}</span>
            <span className="d-note">Ainda cabem {brl(limit.saldo)} até 31/12. No ritmo atual, o ano fecha em {brl(limit.projecaoAnual)} ({projName.toLowerCase()}).</span>
            <button type="button" className="d-link" onClick={() => go("financas")}>Ver finanças</button>
          </div>
        </section>

        <section className="d-card d-s3 d-stat">
          <h2>Faturado em {MES[Number(mes.slice(5, 7)) - 1]}</h2>
          <span className="d-stat-num d-num">{brl(sum(notasMes))}</span>
          <span className="d-note">{notasMes.length} {notasMes.length === 1 ? "nota emitida" : "notas emitidas"}</span>
        </section>
        <section className="d-card d-s3 d-stat">
          <h2>A receber</h2>
          <span className="d-stat-num d-num">{brl(sum(emAberto))}</span>
          <span className="d-note" data-tone={vencidas.length ? "bad" : undefined}>{vencidas.length ? `${brl(sum(vencidas))} vencidos` : upcoming.length ? `Próxima: ${upcoming[0].tomadorNome}, ${dia(upcoming[0].vencimento)}` : "Nada em aberto"}</span>
        </section>
        <section className="d-card d-s3 d-stat">
          <h2>Despesas do mês</h2>
          <span className="d-stat-num d-num">{brl(sum(despesasMes))}</span>
          <span className="d-note">{despesasMes.length ? `${despesasMes.length} ${despesasMes.length === 1 ? "registro" : "registros"}` : "Mande um recibo no chat"}</span>
        </section>
        <section className="d-card d-s3 d-stat">
          <h2>Reserva na Selic</h2>
          {selic.bloqueado ? (
            <>
              <span className="d-stat-num d-stat-lock">Pro</span>
              <button type="button" className="d-link d-note" onClick={() => go("conta")}>Ver o plano Pro</button>
            </>
          ) : (
            <>
              <span className="d-stat-num d-num">{brl(selic.saldoLiquido)}</span>
              <span className="d-note">Guardando {Math.round(settings.pctPoupanca * 100)}% do que entra</span>
              <span className="d-note d-note-sm">{selicLabel(selic.taxa)}</span>
            </>
          )}
        </section>

        <section className="d-card d-s7">
          <div className="d-card-head"><h2>Clientes {clients.length ? <span className="d-count d-num">{clients.length}</span> : null}</h2>{late.length ? <span className="d-aside">{late.length} em atraso</span> : null}</div>
          <div className="d-list">
            {/* Todos os clientes, os atrasados primeiro e marcados com a pill amarela. */}
            {[...late, ...clients.filter((c) => c.status !== "ATRASADO")].map((c) => (
              <React.Fragment key={c.key}>
                <div className="d-row">
                  <span className="d-tile" aria-hidden="true">{c.nome.split(" ").slice(0, 2).map((w) => w[0]).join("")}</span>
                  <span className="d-row-text">
                    <span className="d-name">{c.nome}{c.status === "ATRASADO" ? <span className="d-pill-late">Atrasado</span> : null}</span>
                    <span>{c.status === "ATRASADO"
                      ? `${brl(c.emAberto)} em aberto · ${c.maiorAtrasoDias} ${c.maiorAtrasoDias === 1 ? "dia" : "dias"} de atraso`
                      : `${c.qtdNotas ?? 0} ${c.qtdNotas === 1 ? "nota" : "notas"}${c.ltv ? ` · ${brl(c.ltv)} no total` : ""}${c.emAberto ? ` · ${brl(c.emAberto)} a receber` : ""}`}</span>
                  </span>
                  {c.status === "ATRASADO" ? <button type="button" className={"e-btn d-btn " + (open === c.key ? "e-tile d-btn-sec" : "e-pri")} aria-expanded={open === c.key} onClick={() => setOpen(open === c.key ? null : c.key)}>{open === c.key ? "Fechar" : "Cobrar"}</button> : null}
                </div>
                {open === c.key ? <Cobranca clientKey={c.key} onPaid={paid} /> : null}
              </React.Fragment>
            ))}
            {clients.length ? null : <p className="d-empty">Seus clientes aparecem aqui quando você registrar notas ou cadastrar um cliente.</p>}
          </div>
        </section>

        <section className="d-card d-s5">
          <div className="d-card-head"><h2>Últimos registros</h2></div>
          <Runs runs={runs} />
        </section>
      </div>
      <NewRecord kind={creating} clients={clients} onClose={() => setCreating(null)} onSaved={reload} />
    </Shell>
  );
}

/* ───────────── Finanças ───────────── */
const loadFinancas = () => Promise.all([getLimit(), getLedger(), getClients(), getSelicSafe(), getSettings(), getDasList()]);

// [rótulo, tom do .d-month]
const DAS_SIT = { PAGO: ["Pago", "ok"], VENCIDO: ["Em atraso", "danger"], A_VENCER: ["Vence já", "warn"],
  EM_ABERTO: ["A pagar", "open"], FUTURO: ["Futuro", "off"], NAO_SE_APLICA: ["—", "off"], SEM_REGISTRO: ["Sem registro", "off"] };

/** DAS de cada mês: tocar marca ou desmarca como pago (o alerta de atraso sai junto). */
function DasMeses({ das, reload }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const toggle = async (d) => {
    if (d.situacao === "FUTURO" || d.situacao === "NAO_SE_APLICA") return;
    setBusy(d.competencia); setErr("");
    try { await (d.situacao === "PAGO" ? unmarkDasPaid(d.competencia) : markDasPaid(d.competencia)); reload(); } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  return (
    <section className="d-card d-s12" aria-label="DAS do ano">
      <div className="d-card-head"><h2>DAS de {das[0]?.competencia.slice(0, 4)}</h2><span className="d-aside">Toque no mês para marcar como pago</span></div>
      {err ? <span className="d-msg" data-tone="bad" role="alert">{err}</span> : null}
      <div className="d-months">
        {das.map((d) => {
          const [label, tone] = DAS_SIT[d.situacao];
          const off = d.situacao === "FUTURO" || d.situacao === "NAO_SE_APLICA";
          return (
            <button key={d.competencia} type="button" className="e-btn d-month" data-tone={tone} disabled={off || busy === d.competencia} onClick={() => toggle(d)}
              aria-label={`DAS de ${MES[Number(d.competencia.slice(5, 7)) - 1]}: ${label}${off ? "" : d.situacao === "PAGO" ? ". Toque para desmarcar" : ". Toque para marcar como pago"}`}
            >
              <span className="d-month-name">{MES[Number(d.competencia.slice(5, 7)) - 1].slice(0, 3)}</span>
              <span className="d-month-sit">{busy === d.competencia ? "Salvando…" : label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Financas({ onAsk, go }) {
  const { data, error, reload } = useLoad(loadFinancas);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  // Janelas: { kind: "nota" | "despesa" | "cliente", item? } para criar/editar; { del: {...} } para excluir.
  const [modal, setModal] = useState(null);
  const done = () => { invalidatePanels(); reload(); };
  if (!data) return <Shell>{error ? <Failure error={error} retry={reload} /> : <Loading />}</Shell>;
  const [limit, ledger, clients, selic, settings, dasList] = data;
  const now = nowOf(settings);
  const [lvName, tone] = level(limit.level);
  const byMonth = Array.from({ length: 12 }, (_, i) => ledger.notas.filter((n) => Number(n.dataEmissao.slice(5, 7)) === i + 1).reduce((s, n) => s + n.valor, 0));
  const max = Math.max(1, ...byMonth);
  const nowMonth = Number(now.slice(5, 7)) - 1;
  const notas = [...ledger.notas].sort((a, b) => b.dataEmissao.localeCompare(a.dataEmissao));
  const askDelete = (registro, item) => setModal({ del: registro === "nota"
    ? { title: "Excluir esta nota?", message: `A nota de ${brl(item.valor)} para ${item.tomadorNome} sai do faturamento e deixa de contar para o teto.`, label: "Apagar nota", run: () => deleteRecord("nota", item.id) }
    : registro === "despesa"
      ? { title: "Excluir esta despesa?", message: `A despesa de ${brl(item.valor)} com ${item.fornecedorNome} sai dos seus registros.`, label: "Apagar despesa", run: () => deleteRecord("despesa", item.id) }
      : { title: `Excluir ${item.nome}?`, message: item.qtdNotas ? `O cadastro sai da sua lista. ${item.qtdNotas === 1 ? "A nota dele continua" : `As ${item.qtdNotas} notas dele continuam`} no faturamento.` : "O cadastro sai da sua lista.", label: "Apagar cadastro", run: () => deleteClient(item.id) } });
  const pay = async (id) => {
    setBusy(id); setMsg("");
    try { await markNotaPaid(id); reload(); } catch (e) { setMsg(e.message); } finally { setBusy(""); }
  };
  return (
    <Shell>
      {error ? <Failure error={error} retry={reload} /> : null}
      <div className="d-grid">
        <section className="d-card d-s7">
          <div className="d-card-head"><h2>Faturado em {limit.ano}</h2><span className="d-level d-num" style={{ color: tone }}>{lvName} · {pct(limit.pctBps)}</span></div>
          <span className="d-big">{brl(limit.acumulado)}</span>
          <LimitBar limit={limit} />
          <span className="d-lead">{limit.mensagem}</span>
          <div className="d-facts">
            <span>Teto do ano<b>{brl(limit.teto)}</b></span>
            <span>Ainda cabe<b>{brl(limit.saldo)}</b></span>
            <span>Projeção<b style={{ color: level(limit.projecaoLevel)[1] }}>{brl(limit.projecaoAnual)}</b></span>
          </div>
        </section>
        <section className="d-card d-s5">
          <div className="d-card-head"><h2>Por mês</h2><span className="d-aside">Notas emitidas em {ledger.ano}</span></div>
          <div className="d-chart" aria-hidden="true">
            {byMonth.map((v, i) => <div key={i} data-now={i === nowMonth ? "true" : "false"} title={`${MES[i]}: ${brl(v)}`}><i style={{ height: `${(v / max) * 100}%` }} /><small>{MES[i].slice(0, 1).toUpperCase()}</small></div>)}
          </div>
          <table className="sr-only"><caption>Faturamento por mês em {ledger.ano}</caption><tbody>{byMonth.map((v, i) => <tr key={i}><th scope="row">{MES[i]}</th><td>{brl(v)}</td></tr>)}</tbody></table>
          <button type="button" className="d-link" onClick={() => onAsk("Quanto falta pro teto?")}>Perguntar sobre o teto</button>
        </section>

        <DasMeses das={dasList} reload={reload} />

        <section className="d-card d-s12">
          <div className="d-card-head"><h2>Notas fiscais</h2><span className="d-head-end"><span className="d-aside d-num">{notas.length} em {ledger.ano}</span><button type="button" className="e-btn e-pri d-btn d-btn-sm" onClick={() => setModal({ kind: "nota" })}>Lançar nota</button></span></div>
          {msg ? <span className="d-msg" data-tone="bad" role="alert">{msg}</span> : null}
          <div className="d-tablewrap">
            <table className="d-table">
              <thead><tr><th scope="col">Emissão</th><th scope="col">Cliente</th><th scope="col">Vencimento</th><th scope="col" className="r">Valor</th><th scope="col" className="r">Situação</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead>
              <tbody>
                {notas.map((n) => {
                  const late = !n.pago && n.vencimento < now;
                  return (
                    <tr key={n.id}>
                      <td className="d-num d-nowrap">{dia(n.dataEmissao)}</td>
                      <td>{n.tomadorNome}<div className="d-sub">{n.descricao}</div></td>
                      <td className="d-num d-nowrap" data-late={late || undefined}>{dia(n.vencimento)}</td>
                      <td className="r d-num d-nowrap d-strong">{brl(n.valor)}</td>
                      <td className="r">{n.pago ? <span className="d-chip" data-tone="ok">Paga</span>
                        : <button type="button" className="e-btn e-tile d-btn d-btn-sec d-btn-sm" disabled={busy === n.id} onClick={() => pay(n.id)}>{busy === n.id ? "Marcando…" : late ? "Atrasada · marcar paga" : "Marcar paga"}</button>}</td>
                      <td className="r d-nowrap"><span className="d-rowbtns">
                        <button type="button" className="d-del d-edit" disabled={busy === n.id} onClick={() => setModal({ kind: "nota", item: n })} aria-label={`Corrigir a nota de ${n.tomadorNome}`} title="Corrigir"><Pencil /></button>
                        <button type="button" className="d-del" disabled={busy === n.id} onClick={() => askDelete("nota", n)} aria-label={`Excluir a nota de ${n.tomadorNome}`} title="Excluir"><Trash /></button>
                      </span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {notas.length ? null : (
            <div className="d-emptybox">
              <p className="d-empty">Nenhuma nota em {ledger.ano}. Lance as notas que você já emitiu para acompanhar o teto.</p>
              <button type="button" className="e-btn e-tile d-btn d-btn-sec" onClick={() => setModal({ kind: "nota" })}>Registrar a primeira nota</button>
            </div>
          )}
        </section>

        <section className="d-card d-s7">
          <div className="d-card-head"><h2>Clientes</h2><button type="button" className="e-btn e-tile d-btn d-btn-sec d-btn-sm" onClick={() => setModal({ kind: "cliente" })}>Novo cliente</button></div>
          <div className="d-list">
            {clients.map((c) => (
              <React.Fragment key={c.key}>
                <div className="d-row">
                  <span className="d-row-text"><span className="d-name">{c.nome}{c.qtdNotas ? <span className="d-chip" data-tone="muted">{c.badge}</span> : null}</span>
                    <span>{c.qtdNotas ? `${c.qtdNotas} ${c.qtdNotas === 1 ? "nota" : "notas"} · ${brl(c.ltv)} no total${c.emAberto ? ` · ${brl(c.emAberto)} em aberto` : ""}` : [c.telefone, c.email].filter(Boolean).join(" · ") || "Sem notas ainda"}</span></span>
                  <span className="d-rowbtns">
                    {c.emAberto ? <button type="button" className={"e-btn d-btn " + (open === c.key ? "e-tile d-btn-sec" : "e-pri")} aria-expanded={open === c.key} onClick={() => setOpen(open === c.key ? null : c.key)}>{open === c.key ? "Fechar" : "Cobrar"}</button>
                      : c.qtdNotas ? <span className="d-chip" data-tone="ok">Em dia</span> : null}
                    <button type="button" className="d-del d-edit" onClick={() => setModal({ kind: "cliente", item: c })} aria-label={c.cadastrado ? `Editar ${c.nome}` : `Cadastrar ${c.nome}`} title={c.cadastrado ? "Editar" : "Cadastrar"}><Pencil /></button>
                    {c.cadastrado ? <button type="button" className="d-del" onClick={() => askDelete("cliente", c)} aria-label={`Excluir o cadastro de ${c.nome}`} title="Excluir"><Trash /></button> : null}
                  </span>
                </div>
                {open === c.key ? <Cobranca clientKey={c.key} onPaid={() => { setOpen(null); reload(); }} /> : null}
              </React.Fragment>
            ))}
            {clients.length ? null : (
              <div className="d-emptybox">
                <p className="d-empty">Nenhum cliente ainda. Cadastre quem compra de você para cobrar e emitir notas mais rápido.</p>
                <button type="button" className="e-btn e-tile d-btn d-btn-sec" onClick={() => setModal({ kind: "cliente" })}>Cadastrar o primeiro cliente</button>
              </div>
            )}
          </div>
        </section>
        <section className="d-card d-s5">
          <div className="d-card-head"><h2>Reserva na Selic</h2><span className="d-aside">{Math.round(settings.pctPoupanca * 100)}% do que entra</span></div>
          {selic.bloqueado ? (
            <div className="d-emptybox">
              <p className="d-empty">{selic.mensagem}</p>
              <button type="button" className="e-btn e-pri d-btn" onClick={() => go?.("conta")}>Conhecer o Pro</button>
            </div>
          ) : (
            <>
              <span className="d-mid">{brl(selic.saldoLiquido)}</span>
              <span className="d-note">Guardando {brl(selic.aporteMensal)} por mês por {selic.meses} meses. {selicLabel(selic.taxa)} ao ano. Rende {brl(selic.rendimentoLiquido)} líquidos sobre {brl(selic.totalInvestido)} guardados.</span>
              <div className="d-chart d-chart-sm" aria-hidden="true">
                {selic.serie.map((p) => <div key={p.mes}><i style={{ height: `${selic.saldoBruto ? (p.saldoBruto / selic.saldoBruto) * 100 : 0}%`, opacity: 0.3 + 0.7 * (p.mes / selic.meses) }} /></div>)}
              </div>
            </>
          )}
        </section>

        {/* Despesas: card próprio, em lista, no estilo do card de clientes. */}
        <section className="d-card d-s12">
          <div className="d-card-head"><h2>Despesas {ledger.despesas.length ? <span className="d-count d-num">{ledger.despesas.length}</span> : null}</h2>
            <button type="button" className="e-btn e-tile d-btn d-btn-sec d-btn-sm" onClick={() => setModal({ kind: "despesa" })}>Nova despesa</button></div>
          <div className="d-list d-list-compact">
            {ledger.despesas.map((d) => (
              <div className="d-row" key={d.id}>
                <span className="d-tile" aria-hidden="true">{String(d.fornecedorNome ?? "").replace(/^[\d.\s/-]+/, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "—"}</span>
                <span className="d-row-text"><span title={d.fornecedorNome}>{d.fornecedorNome}</span><span title={d.descricao}>{dia(d.data)}{d.descricao ? ` · ${d.descricao}` : ""}</span></span>
                <span className="d-amount d-num">{brl(d.valor)}</span>
                <span className="d-rowbtns">
                  <button type="button" className="d-del d-edit" disabled={busy === d.id} onClick={() => setModal({ kind: "despesa", item: d })} aria-label={`Corrigir a despesa de ${d.fornecedorNome}`} title="Corrigir"><Pencil /></button>
                  <button type="button" className="d-del" disabled={busy === d.id} onClick={() => askDelete("despesa", d)} aria-label={`Excluir a despesa de ${d.fornecedorNome}`} title="Excluir"><Trash /></button>
                </span>
              </div>
            ))}
            {ledger.despesas.length ? null : <p className="d-empty">Nenhuma despesa ainda. Registre aqui ou mande a foto de um recibo no chat.</p>}
          </div>
        </section>
      </div>
      <NotaModal open={modal?.kind === "nota"} nota={modal?.item} clients={clients} onClose={() => setModal(null)} onSaved={done} onDeleted={done} />
      <DespesaModal open={modal?.kind === "despesa"} despesa={modal?.item} onClose={() => setModal(null)} onSaved={done} onDeleted={done} />
      <ClientModal open={modal?.kind === "cliente"} client={modal?.item} onClose={() => setModal(null)} onSaved={done} onDeleted={done} />
      <ConfirmDelete open={!!modal?.del} onClose={() => setModal(null)} title={modal?.del?.title ?? ""} message={modal?.del?.message} confirmLabel={modal?.del?.label} onConfirm={() => modal.del.run()} onDone={done} />
    </Shell>
  );
}

/* ───────────── Conta ───────────── */
const loadConta = () => Promise.all([getProfile(), getSettings(), getAudit()]);

/** Aquece as três telas em segundo plano, para que abram sem espera. */
export function prefetchPanels() {
  for (const load of [loadPainel, loadFinancas, loadConta]) if (!cache.has(load)) fetchInto(load).catch(() => {});
}
// [chave, rótulo, seção, tipo, dica]
const FIELDS = [
  ["nome", "Nome", "dados"], ["chavePix", "Chave Pix", "dados", "text", "Vai nas mensagens de cobrança"],
  ["nomeEmpresarial", "Nome empresarial", "empresa"], ["cnpj", "CNPJ", "empresa", "text", "Só números, 14 dígitos"], ["cnaePrincipal", "CNAE principal", "empresa"],
  ["dataAbertura", "Abertura do CNPJ", "empresa", "date"], ["optanteSimeiDesde", "No MEI desde", "empresa", "date"], ["bairro", "Bairro", "empresa"],
];
const EDITABLE = [...FIELDS.map(([k]) => k), "tipoAtividade"];
const OPTIONAL = new Set(["bairro", "chavePix"]);
const initials = (nome) => (nome || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";

function AcPage({ children, busy }) {
  return <div className="ac-page"><div className="ac-card e-view" aria-busy={busy || undefined}><div className="ac-inner">{children}</div></div></div>;
}
function AcSection({ title, children, note }) {
  return (
    <section className="ac-section" aria-label={title}>
      {title ? <h2 className="ac-label">{title}</h2> : null}
      <div className="ac-group">{children}</div>
      {note ? <p className="ac-note">{note}</p> : null}
    </section>
  );
}
export function Conta({ me, onConversationsCleared }) {
  const { data, error, reload } = useLoad(loadConta);
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [prefs, setPrefs] = useState(null);
  const [saving, setSaving] = useState("");
  const [msg, setMsg] = useState({});
  const [ask, setAsk] = useState(null); // modal de confirmação: "conv" | "account" | null
  const [pwd, setPwd] = useState("");
  useEffect(() => { if (data) { setSaved(data[0]); setForm(data[0]); setPrefs(data[1]); } }, [data]);

  if (!data || !form || !prefs) {
    return (
      <AcPage busy={!error}>
        {error ? <div className="d-fail" role="alert"><span>{error.message}</span><button type="button" className="e-btn e-tile d-btn d-btn-sec" onClick={reload}>Tentar de novo</button></div> : (
          <div aria-label="Carregando">
            <div className="ac-me"><span className="ac-avatar ac-skel" /><span className="ac-me-text"><i className="ac-skel ac-skel-line" style={{ width: 160 }} /><i className="ac-skel ac-skel-line" style={{ width: 220 }} /></span></div>
            {[4, 5, 2].map((n, s) => (
              <div className="ac-section" key={s}><i className="ac-skel ac-skel-line" style={{ width: 90, margin: "0 0 10px 4px" }} />
                <div className="ac-group">{Array.from({ length: n }, (_, i) => <div className="ac-row" key={i}><i className="ac-skel ac-skel-line" style={{ width: 120 }} /><i className="ac-skel ac-skel-line" style={{ width: 90 }} /></div>)}</div>
              </div>
            ))}
          </div>
        )}
      </AcPage>
    );
  }
  const [, , audit] = data;
  const say = (k, tone, text) => setMsg((m) => ({ ...m, [k]: { tone, text } }));
  const dirty = EDITABLE.some((k) => (form[k] ?? "") !== (saved[k] ?? ""));
  const nome = me?.nome || saved.nome;
  const email = me?.email;

  const saveProfile = async (e) => {
    e.preventDefault(); if (!dirty) return;
    setSaving("profile"); say("profile", "", "");
    try { const p = await updateProfile(form); setSaved(p); setForm(p); say("profile", "ok", "Alterações salvas."); } catch (err) { say("profile", "bad", err.message); } finally { setSaving(""); }
  };
  const savePrefs = async (patch) => {
    setSaving("prefs"); say("prefs", "", "");
    try { setPrefs(await updateSettings(patch)); say("prefs", "ok", "Salvo."); } catch (err) { say("prefs", "bad", err.message); } finally { setSaving(""); }
  };
  // Confirmações destrutivas em modal próprio (ConfirmDelete), nunca confirm/prompt nativos.
  const clearAll = () => setAsk("conv");
  // LGPD: baixar todos os dados e apagar a conta (pede a senha e é irreversível).
  const exportData = async () => {
    setSaving("export"); say("account", "", "");
    try { downloadJson(await exportAccount(), `emprio-meus-dados-${today()}.json`); say("account", "ok", "Arquivo baixado."); } catch (err) { say("account", "bad", err.message); } finally { setSaving(""); }
  };
  const removeAccount = () => { setPwd(""); setAsk("account"); };
  const signOut = async () => {
    setSaving("out"); say("out", "", "");
    try { await logout(); window.location.assign("/entrar"); } catch (err) { say("out", "bad", err.message); setSaving(""); }
  };
  const Msg = ({ k }) => msg[k]?.text ? <p className="ac-note"><span className="d-msg" data-tone={msg[k].tone} role={msg[k].tone === "bad" ? "alert" : "status"}>{msg[k].text}</span></p> : null;
  const set = (k, v) => setForm({ ...form, [k]: k === "cnpj" ? v.replace(/\D/g, "").slice(0, 14) : v });
  const field = ([k, label, , type, hint]) => (
    <div className="ac-row ac-row-field" key={k}>
      <label htmlFor={"ac-" + k}>{label}</label>
      <input id={"ac-" + k} className="ac-input" type={type ?? "text"} value={form[k] ?? ""} onChange={(e) => set(k, e.target.value)}
        inputMode={k === "cnpj" ? "numeric" : undefined} placeholder={hint ?? (OPTIONAL.has(k) ? "Opcional" : "")} required={!OPTIONAL.has(k)}
        aria-describedby={hint ? "ac-h-" + k : undefined} />
      {hint ? <span id={"ac-h-" + k} className="sr-only">{hint}</span> : null}
    </div>
  );
  const pctVal = Math.round(prefs.pctPoupanca * 100);
  const savePct = () => savePrefs({ pctPoupanca: prefs.pctPoupanca });

  return (
    <AcPage>
      {error ? <div className="d-fail ac-fail" role="alert"><span>{error.message}</span><button type="button" className="e-btn e-tile d-btn d-btn-sec" onClick={reload}>Tentar de novo</button></div> : null}
      <div className="ac-me">
        <span className="ac-avatar" aria-hidden="true">{initials(nome)}</span>
        <span className="ac-me-text"><span className="ac-me-name">{nome}</span>{email ? <span className="ac-me-sub">{email}</span> : null}</span>
      </div>

      <PlanSection onChanged={invalidatePanels} />

      <form onSubmit={saveProfile}>
        {saved.incompleto ? <p className="ac-note ac-incomplete">Falta o CNPJ da sua empresa. Preencha os dados abaixo para o Emprio calcular o teto e o DAS do seu MEI.</p> : null}
        <AcSection title="Seus dados">{FIELDS.filter((f) => f[2] === "dados").map(field)}</AcSection>
        <AcSection title="Empresa" note="O Emprio atende o Rio de Janeiro.">
          {FIELDS.filter((f) => f[2] === "empresa").map(field)}
          <div className="ac-row ac-row-field">
            <label htmlFor="ac-tipo">Atividade</label>
            <select id="ac-tipo" className="ac-input ac-select" value={form.tipoAtividade} onChange={(e) => set("tipoAtividade", e.target.value)}>
              {Object.entries(ATIVIDADE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="ac-row"><span>Município</span><span className="ac-value">{form.municipio || "Rio de Janeiro"} · {form.uf || "RJ"}</span></div>
        </AcSection>
        {dirty || msg.profile?.text ? (
          <div className="ac-actions">
            {dirty ? <button type="submit" className="e-btn e-pri d-btn" disabled={saving === "profile"}>{saving === "profile" ? "Salvando…" : "Salvar alterações"}</button> : null}
            {dirty ? <button type="button" className="ac-link" onClick={() => { setForm(saved); say("profile", "", ""); }}>Descartar</button> : null}
            {msg.profile?.text ? <span className="d-msg" data-tone={msg.profile.tone} role={msg.profile.tone === "bad" ? "alert" : "status"}>{msg.profile.text}</span> : null}
          </div>
        ) : null}
      </form>

      <AcSection title="Reserva">
        <div className="ac-row ac-row-field ac-row-range">
          <label htmlFor="ac-pct">Guardar do que entra</label>
          <span className="ac-range">
            <input id="ac-pct" type="range" min="0" max="50" step="1" value={pctVal} aria-valuetext={`${pctVal}%`}
              onChange={(e) => setPrefs({ ...prefs, pctPoupanca: Number(e.target.value) / 100 })} onPointerUp={savePct} onKeyUp={savePct} />
            <b className="d-num" aria-hidden="true">{pctVal}%</b>
          </span>
        </div>
        <div className="ac-row ac-row-field">
          <label htmlFor="ac-selic">Selic ao ano</label>
          <span className="ac-suffix">
            <input id="ac-selic" className="ac-input d-num" type="number" min="0" max="100" step="0.25" placeholder="do dia" aria-describedby="ac-h-selic"
              value={prefs.selicAnual === null || prefs.selicAnual === undefined ? "" : Number((prefs.selicAnual * 100).toFixed(2))}
              onChange={(e) => setPrefs({ ...prefs, selicAnual: e.target.value === "" ? null : Number(e.target.value) / 100 })}
              onBlur={() => { savePrefs({ selicAnual: prefs.selicAnual ?? null }); invalidatePanels(); }} />
            <span aria-hidden="true">%</span>
          </span>
        </div>
      </AcSection>
      <p className="ac-note ac-note-tight" id="ac-h-selic">Em branco, o Emprio usa a taxa do dia do Banco Central.</p>
      <Msg k="prefs" />

      <AcSection title="Conferências do assistente">
        {[["Pedidos analisados", audit.runs], ["Consultas a regras e dados", audit.toolCalls], ["Resultados barrados pelo código", audit.blocks], ["Erros corrigidos sozinho", audit.selfCorrections], ["Paradas obrigatórias", audit.hardStops]].map(([k, v]) => (
          <div className="ac-row" key={k}><span>{k}</span><span className="ac-value d-num">{v}</span></div>
        ))}
      </AcSection>

      <AcSection title="Conversas">
        <button type="button" className="ac-row ac-row-btn" data-tone="danger" disabled={saving === "conv"} onClick={clearAll}>{saving === "conv" ? "Apagando…" : "Apagar todas as conversas"}</button>
      </AcSection>
      <Msg k="conv" />

      <AcSection title="Seus dados" note="Os arquivos enviados ao chat ficam guardados na conversa e só você os vê; apagar a conversa apaga os arquivos. Análises não confirmadas saem em 90 dias.">
        <button type="button" className="ac-row ac-row-btn" disabled={saving === "export"} onClick={exportData}>{saving === "export" ? "Preparando…" : "Baixar todos os meus dados"}</button>
        <button type="button" className="ac-row ac-row-btn" data-tone="danger" disabled={saving === "delete"} onClick={removeAccount}>{saving === "delete" ? "Apagando…" : "Apagar minha conta"}</button>
      </AcSection>
      <Msg k="account" />

      <AcSection title="">
        <button type="button" className="ac-row ac-row-btn" data-tone="danger" disabled={saving === "out"} onClick={signOut}>{saving === "out" ? "Saindo…" : "Sair da conta"}</button>
      </AcSection>
      <Msg k="out" />

      <ConfirmDelete open={ask === "conv"} onClose={() => setAsk(null)} title="Apagar todas as conversas?"
        message="Todo o histórico do assistente sai da sua conta. Notas, despesas e clientes continuam. Isso não pode ser desfeito."
        confirmLabel="Apagar conversas" onConfirm={() => deleteAllConversations()}
        onDone={() => { say("conv", "ok", "Conversas apagadas."); onConversationsCleared?.(); }} />
      <ConfirmDelete open={ask === "account"} onClose={() => setAsk(null)} title="Apagar sua conta?"
        message="Notas, despesas, clientes, análises e conversas são apagados para sempre. Antes, se quiser, baixe seus dados."
        confirmLabel="Apagar minha conta" confirmDisabled={!pwd} onConfirm={() => deleteAccount(pwd)}
        onDone={() => window.location.assign("/")}>
        <label className="ac-confirm-pwd">
          <span>Digite sua senha para confirmar</span>
          <input className="e-input" type="password" autoComplete="current-password" value={pwd} onChange={(e) => setPwd(e.target.value)} />
        </label>
      </ConfirmDelete>
    </AcPage>
  );
}
