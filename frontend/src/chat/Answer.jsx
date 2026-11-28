"use client";
import React, { useState } from "react";
import { actionKey, confirmRun, runAction, undoRun } from "./api";
import { ClientModal, ConfirmDelete, DespesaModal, NotaModal, TrashIcon, maskDoc } from "./Records";

export const brl = (cents) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
export const pct = (bps) => (bps / 100).toFixed(2).replace(".", ",") + "%";

const Icon = ({ d }) => <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

function CopyButton({ text, label }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn ghost" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1800); } catch { setDone(false); } }}>
      {done ? "Copiado!" : label}
    </button>
  );
}

const Rows = ({ rows }) => <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

const ROLE = {
  EMITIDA_PELO_MEI: ["Emitida por você", "ok"],
  RECEBIDA_PELO_MEI: ["Recebida por você", "ok"],
  DE_TERCEIROS: ["Nota de terceiros", "warn"],
  INDEFINIDO: ["Papel a confirmar", "warn"],
};
const place = (p) => [p.municipio, p.uf].filter(Boolean).join("/");
const dash = "não lido";
const doc = (p) => (p.doc ? maskDoc(p.doc) : dash);
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : dash);
const pctAliq = (a) => (a === null || a === undefined ? dash : (a * 100).toFixed(2).replace(".", ",") + "%");
const moeda = (c) => (c === null || c === undefined ? dash : brl(c));

function Section({ title, rows }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined);
  if (!shown.length) return null;
  return <div className="sec"><h4>{title}</h4><Rows rows={shown} /></div>;
}

/** Nota lida de foto ou PDF: o que foi lido, de que lado do MEI ela está, e o que dá para fazer. Nada é registrado sozinho. */
function NotaLidaCard({ lida }) {
  const n = lida.nota;
  const [label, tone] = ROLE[lida.papel] ?? ROLE.INDEFINIDO;
  const naoLido = lida.camposNaoLidos ?? [];
  return (
    <section className="card nota-lida">
      <h3>NFS-e{n.numero ? ` nº ${n.numero}` : ""} <span className="role" data-tone={tone}>{label}</span></h3>
      <Section title="Emitente" rows={[["Nome", n.emitente.nome ?? dash], ["CNPJ/CPF", doc(n.emitente)], ["Local", place(n.emitente) || null]]} />
      <Section title="Tomador" rows={[["Nome", n.tomador.nome ?? dash], ["CNPJ/CPF", doc(n.tomador)], ["Local", place(n.tomador) || null]]} />
      <Section title="Serviço" rows={[
        ["Código de tributação", n.codigoTributacao], ["Descrição do código", n.codigoServicoDescricao], ["CNAE", n.cnae],
        ["Discriminação", n.discriminacao], ["Emissão", dataBr(n.dataEmissao)], ["Competência", n.competencia], ["Série/DPS", n.serieDps],
        ["Chave de acesso", n.chaveAcesso ? n.chaveAcesso.replace(/(.{4})/g, "$1 ").trim() : null],
      ]} />
      <Section title="Valores" rows={[
        ["Valor do serviço", moeda(n.valorServico ?? lida.valor)],
        ...(n.valorDeducoes ? [["Deduções/descontos", moeda(n.valorDeducoes)]] : []),
        ...(n.valorRetencoes ? [["Retenções", moeda(n.valorRetencoes)]] : []),
        ["Valor líquido", moeda(n.valorLiquido ?? lida.valor)],
      ]} />
      <Section title="Impostos" rows={[
        ["ISS retido", n.issRetido === null ? dash : n.issRetido ? "sim" : "não"], ["Alíquota", n.aliquota === null ? null : pctAliq(n.aliquota)],
        ["ISS", n.issValor === null ? null : moeda(n.issValor)], ["Município de incidência", n.municipioIncidencia],
      ]} />
      {naoLido.length ? <p className="unread">Não consegui ler: {naoLido.join(", ")}.</p> : null}
      {lida.avisos.length ? <ul className="warnings in-card">{lida.avisos.map((a) => <li key={a}>{a}</li>)}</ul> : null}
      {lida.papel === "DE_TERCEIROS" ? <p className="unread">Nada foi registrado nem somado ao seu teto.</p> : null}
    </section>
  );
}

function DocumentCard({ run }) {
  const d = run.deliverable;
  if (!d) return null;
  if (d.kind === "NOTA_LIDA") return <NotaLidaCard lida={d.lida} />;
  if (d.kind === "ESPELHO_NFSE") {
    const e = d.espelho;
    return (
      <section className="card">
        <h3>Espelho da NFS-e <small>rascunho, não emitido</small></h3>
        <Rows rows={[["Para", e.tomador.nome], ["Documento", e.tomador.doc ?? "não informado"], ["Serviço", e.servico.descricao], ["CNAE", e.servico.cnae], ["Valor", brl(e.valorServico)], ["Emissão", e.emissaoObrigatoria ? "obrigatória (empresa)" : "confira: sem CNPJ confirmado"]]} />
        <footer><CopyButton text={d.textoCopiavel} label="Copiar espelho" /></footer>
      </section>
    );
  }
  if (d.kind === "PETICAO_ADMINISTRATIVA") {
    const p = d.peticao;
    return (
      <section className="card">
        <h3>{d.bloqueadoPlano ? "Notificação lida" : "Minuta de contestação"} <small>{d.bloqueadoPlano ? "minuta no plano Pro" : "revise antes de protocolar"}</small></h3>
        <Rows rows={[["Notificação", p.numeroAuto ?? "—"], ["Valor contestado", p.valorContestado === null ? "—" : brl(p.valorContestado)], ["Prazo", p.prazo.diasRestantes === null ? "informe a data de ciência" : p.prazo.diasRestantes < 0 ? "vencido, pelo que foi lido" : `${p.prazo.diasRestantes} dias`]]} />
        {d.bloqueadoPlano ? (
          <div className="steps"><b>Minuta de contestação</b><p>{d.bloqueadoPlano.mensagem}</p></div>
        ) : (
          <>
            <details className="doc"><summary>Ler a minuta completa</summary><pre>{d.textoCopiavel}</pre></details>
            <div className="steps"><b>Antes e durante o protocolo</b><ul>{p.instrucoesProtocolo.map((x) => <li key={x}>{x}</li>)}</ul></div>
            <footer><CopyButton text={d.textoCopiavel} label="Copiar minuta" /></footer>
          </>
        )}
      </section>
    );
  }
  if (d.kind === "ALERTA_VEDACAO") {
    const a = d.alerta;
    return (
      <section className="card danger">
        <h3>Emissão bloqueada</h3>
        <Rows rows={[["Encontrado", a.termosDetectados.join(", ") || a.cnaeSugerido || "—"], ...(a.valorPretendido ? [["Valor pretendido", brl(a.valorPretendido)]] : []), ...(a.valorPretendido && a.impactoTeto ? [["Teto, se fosse somado", pct(a.impactoTeto.pctBps)]] : [])]} />
      </section>
    );
  }
  if (d.kind === "NOTA_IMPORTADA") {
    const data = d.data.split("-").reverse().join("/");
    return (
      <section className="card">
        <h3>{d.papel === "RECEITA" ? "Nota emitida" : "Nota recebida"} <small>lida do XML, sem IA</small></h3>
        <Rows rows={[[d.papel === "RECEITA" ? "Para" : "De", d.contraparte.nome], ["Documento", d.contraparte.doc ?? "não informado"], ["Número", d.numero ?? "—"], ["Data", data], ["Descrição", d.descricao], ["Valor", brl(d.valor)]]} />
      </section>
    );
  }
  if (d.kind === "REGISTRO_DESPESA") return <section className="card"><h3>Despesa</h3><Rows rows={[["Fornecedor", d.despesa.fornecedorNome], ["Valor", brl(d.despesa.valor)]]} /></section>;
  return <section className="card"><h3>Estimativa</h3><pre>{d.textoCopiavel}</pre></section>;
}

function Confirm({ action, duplicate, onConfirmed, decided, onDecided }) {
  const [state, setState] = useState(decided ?? "open");
  const settle = (next) => { setState(next); onDecided?.(action.runId, next); };
  const [error, setError] = useState("");
  const [needsForce, setNeedsForce] = useState(!!duplicate);
  const go = async () => {
    setState("sending"); setError("");
    try {
      const r = await confirmRun(action.runId, needsForce);
      settle("done"); onConfirmed?.(r?.limite);
    } catch (e) {
      if (e.code === "POSSIBLE_DUPLICATE") setNeedsForce(true);
      setError(e.code === "POSSIBLE_DUPLICATE" ? "Já existe um registro igual. Registre de novo só se for outro serviço." : e.message);
      setState("open");
    }
  };
  const undo = async () => {
    setState("sending"); setError("");
    try { const r = await undoRun(action.runId); settle("open"); onConfirmed?.(r?.limite); } catch (e) { setError(e.message); setState("done"); }
  };
  if (state === "done") return (
    <div className="confirm">
      {error ? <p className="status bad" role="alert">{error}</p> : null}
      <p className="status ok"><Icon d="M20 6 9 17l-5-5" />Registrado com a sua confirmação. <button type="button" className="link" onClick={undo}>Desfazer</button></p>
    </div>
  );
  if (state === "skipped") return <p className="status">Nada foi registrado.</p>;
  return (
    <div className="confirm">
      {error ? <p className="status bad" role="alert">{error}</p> : null}
      <div className="confirm-row">
        <button type="button" className="btn ghost" onClick={() => settle("skipped")} disabled={state === "sending"}>Agora não</button>
        <button type="button" className="btn" onClick={go} disabled={state === "sending"}>{state === "sending" ? "Registrando…" : needsForce ? "Registrar mesmo assim" : action.rotulo}</button>
      </div>
    </div>
  );
}

/** Ação proposta pelo chat (marcar pago, excluir, cadastrar…). Só acontece no clique; o texto do botão é do código. */
const DONE_TEXT = {
  MARCAR_NOTA_PAGA: "Nota marcada como paga.", MARCAR_NOTA_ABERTA: "Nota de volta para em aberto.", MARCAR_DAS_PAGO: "DAS marcado como pago.",
  EXCLUIR_REGISTRO: "Registro excluído.", CRIAR_CLIENTE: "Cliente cadastrado.", EDITAR_CLIENTE: "Cadastro atualizado.", EXCLUIR_CLIENTE: "Cadastro excluído.",
  REGISTRAR_NOTA: "Nota registrada no seu faturamento.", REGISTRAR_DESPESA: "Despesa registrada.", EDITAR_REGISTRO: "Registro corrigido.",
};
const DANGER = new Set(["EXCLUIR_REGISTRO", "EXCLUIR_CLIENTE"]);
const DATA_BR = (d) => (d ? d.split("-").reverse().join("/") : "");

/** Linhas do cartão: o que exatamente vai ser salvo. */
function proposalRows(a) {
  if (a.tipo === "CRIAR_CLIENTE") {
    const c = a.cliente;
    return { title: "Cliente novo", rows: [["Nome", c.nome], ...(c.documento ? [["Documento", maskDoc(c.documento)]] : []), ...(c.telefone ? [["Telefone", c.telefone]] : []), ...(c.email ? [["E-mail", c.email]] : []), ...(c.observacao ? [["Observação", c.observacao]] : [])] };
  }
  if (a.tipo === "REGISTRAR_NOTA") {
    const n = a.nota;
    return { title: "Nota emitida", note: "lançamento, não emite nota", rows: [["Para", n.tomadorNome], ...(n.tomadorDoc ? [["Documento", maskDoc(n.tomadorDoc)]] : []), ["Serviço", n.descricao], ["Valor", brl(n.valor)], ["Emissão", DATA_BR(n.dataEmissao)], ...(n.vencimento ? [["Vencimento", DATA_BR(n.vencimento)]] : []), ...(n.pago ? [["Situação", "já paga"]] : [])] };
  }
  if (a.tipo === "REGISTRAR_DESPESA") {
    const d = a.despesa;
    return { title: "Despesa", rows: [["Fornecedor", d.fornecedorNome], ...(d.fornecedorDoc ? [["Documento", maskDoc(d.fornecedorDoc)]] : []), ["Descrição", d.descricao], ["Valor", brl(d.valor)], ["Data", DATA_BR(d.data)]] };
  }
  return null;
}

/** Janela para ajustar a proposta antes de salvar. Salvar pela janela conta como a confirmação da pessoa. */
function AdjustModal({ action, open, onClose, onSaved }) {
  if (action.tipo === "CRIAR_CLIENTE") {
    const c = action.cliente;
    return <ClientModal open={open} onClose={onClose} client={{ nome: c.nome, doc: c.documento, telefone: c.telefone, email: c.email, observacao: c.observacao }} onSaved={onSaved} />;
  }
  if (action.tipo === "REGISTRAR_NOTA") return <NotaModal open={open} onClose={onClose} initial={action.nota} onSaved={onSaved} />;
  if (action.tipo === "REGISTRAR_DESPESA") return <DespesaModal open={open} onClose={onClose} initial={action.despesa} onSaved={onSaved} />;
  return null;
}

function ActionButton({ action, decided, onDecided, onConfirmed }) {
  const [state, setState] = useState(decided ?? "open");
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const key = actionKey(action);
  const settle = (next) => { setState(next); onDecided?.(key, next); };
  const danger = DANGER.has(action.tipo);
  const card = proposalRows(action);
  // Exclusão: o botão diz só "Excluir"; o que será excluído vai no texto acima e no modal.
  const alvo = danger ? String(action.rotulo ?? "").replace(/^Excluir\s+(?:o cadastro de|a despesa|a nota|o registro|o|a)?\s*/i, "").replace(/^de\s+/i, "") : "";
  const alvoTexto = danger ? (action.tipo === "EXCLUIR_CLIENTE" ? `Cadastro de ${alvo}` : /despesa/i.test(action.rotulo) ? `Despesa de ${alvo}` : /nota/i.test(action.rotulo) ? `Nota de ${alvo}` : alvo) : "";
  const done = (r) => { settle("done"); onConfirmed?.(r?.limite); };
  const go = async () => {
    setState("sending"); setError("");
    try { done(await runAction(action)); } catch (e) { setError(e.message); setState("open"); }
  };
  if (state === "done") return <p className="status ok"><Icon d="M20 6 9 17l-5-5" />{DONE_TEXT[action.tipo] ?? "Feito."}</p>;
  if (state === "skipped") return <p className="status">Nada foi alterado.</p>;
  return (
    <div className="confirm">
      {card ? (
        <section className="card">
          <h3>{card.title} <small>{card.note ?? "nada foi salvo ainda"}</small></h3>
          <Rows rows={card.rows} />
        </section>
      ) : null}
      {danger && alvoTexto ? <p className="confirm-what">{alvoTexto}</p> : null}
      {error ? <p className="status bad" role="alert">{error}</p> : null}
      <div className="confirm-row">
        <button type="button" className="btn ghost" onClick={() => settle("skipped")} disabled={state === "sending"}>Agora não</button>
        {card ? <button type="button" className="btn ghost" onClick={() => setAdjusting(true)} disabled={state === "sending"}>Ajustar</button> : null}
        <button type="button" className={"btn" + (danger ? " danger" : "")} onClick={danger ? () => setAsking(true) : go} disabled={state === "sending"}>
          {danger ? <TrashIcon size={15} /> : null}{state === "sending" ? (danger ? "Excluindo…" : "Salvando…") : danger ? "Excluir" : action.rotulo}
        </button>
      </div>
      {danger ? (
        <ConfirmDelete open={asking} onClose={() => setAsking(false)} title="Excluir?" confirmLabel="Excluir"
          message={`${alvoTexto}. ` + (action.tipo === "EXCLUIR_CLIENTE" ? "O cadastro sai da sua lista. As notas desse cliente continuam no faturamento." : "O valor sai das suas contas. Isso não pode ser desfeito por aqui.")}
          onConfirm={() => runAction(action)} onDone={done} />
      ) : null}
      {card ? <AdjustModal action={action} open={adjusting} onClose={() => setAdjusting(false)} onSaved={done} /> : null}
    </div>
  );
}

export default function Answer({ data, onConfirmed, decided = {}, onDecided }) {
  const run = data.documento;
  const fontes = data.fontes ?? [];
  return (
    <div className="answer">
      {data.status === "RESERVA" ? <div className="tags"><span data-kind="reserva">só dados consultados</span></div> : null}
      <p className="text">{data.resposta.texto}</p>
      {run ? <DocumentCard run={run} /> : null}
      {(data.cobrancas ?? []).map((c) => (
        <section className="card" key={c.cliente}>
          <h3>Cobrança pronta <small>não foi enviada</small></h3>
          <p className="message">{c.mensagem}</p>
          <footer><CopyButton text={c.mensagem} label="Copiar" /><a className="btn" href={c.waLink} target="_blank" rel="noreferrer">Abrir no WhatsApp</a></footer>
        </section>
      ))}
      {data.resposta.avisos.length ? <ul className="warnings">{data.resposta.avisos.map((a) => <li key={a}>{a}</li>)}</ul> : null}
      {data.acoesPropostas.map((a) => a.tipo === "CONFIRMAR_REGISTRO"
        ? <Confirm key={a.runId} action={a} duplicate={run?.possivelDuplicata} onConfirmed={onConfirmed} decided={decided[a.runId]} onDecided={onDecided} />
        : <ActionButton key={actionKey(a)} action={a} decided={decided[actionKey(a)]} onDecided={onDecided} onConfirmed={onConfirmed} />)}
      {fontes.length ? (
        <div className="sources">
          <b>Fontes</b>
          {fontes.map((s) => {
            const label = <>{s.titulo}{s.confianca !== "CONFERIDO" ? <em>{s.confianca === "CONTROVERSO" ? "há divergência" : "fonte secundária"}</em> : null}</>;
            return s.url.includes("emprio.local") ? <span key={s.id}>{label}</span> : <a key={s.id} href={s.url} target="_blank" rel="noreferrer">{label}</a>;
          })}
        </div>
      ) : null}
    </div>
  );
}
