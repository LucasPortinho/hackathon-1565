"use client";
// Cadastro de clientes e lançamento manual de notas e despesas: janelas (modais) e a confirmação de exclusão.
// Cada componente chama a API sozinho e avisa o pai por onSaved/onDeleted; quem abre a janela recarrega os dados.
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient, createDespesa, createNota, deleteClient, deleteRecord, updateClient, updateDespesa, updateNota } from "./api";
import "./records.css";

// ───── Formatação e validação ─────

export const formatBRL = (cents) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((cents ?? 0) / 100);

/** Só letras e números, em maiúsculas (o CNPJ novo pode ter letras nas 12 primeiras posições). */
export const cleanDoc = (v) => String(v ?? "").replace(/[^0-9A-Za-z]/g, "").toUpperCase().slice(0, 14);

/** Máscara enquanto digita: até 11 dígitos é CPF; depois, CNPJ. */
export function maskDoc(v) {
  const d = cleanDoc(v);
  if (d.length <= 11 && /^\d*$/.test(d)) {
    return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  }
  return d.replace(/^(\w{2})(\w)/, "$1.$2").replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3").replace(/\.(\w{3})(\w)/, ".$1/$2").replace(/(\w{4})(\d{1,2})$/, "$1-$2");
}

function cpfOk(d) {
  if (!/^\d{11}$/.test(d) || /^(\d)\1{10}$/.test(d)) return false;
  const n = d.split("").map(Number);
  const dv = (len) => { let s = 0; for (let i = 0; i < len; i++) s += n[i] * (len + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === n[9] && dv(10) === n[10];
}
function cnpjOk(d) {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(d) || /^(.)\1{13}$/.test(d)) return false;
  const val = (c) => c.charCodeAt(0) - 48;
  const dv = (base, pesos) => { let s = 0; for (let i = 0; i < pesos.length; i++) s += val(base[i]) * pesos[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
  const d1 = dv(d.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = dv(d.slice(0, 12) + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === val(d[12]) && d2 === val(d[13]);
}

/** { ok, doc (limpo ou null), tipo, erro } — mesmas regras do servidor (módulo 11). */
export function checkDoc(v) {
  const d = cleanDoc(v);
  if (!d) return { ok: true, doc: null, tipo: null, erro: "" };
  if (/^\d{11}$/.test(d)) return cpfOk(d) ? { ok: true, doc: d, tipo: "CPF", erro: "" } : { ok: false, doc: d, tipo: "CPF", erro: "CPF inválido. Confira os números." };
  if (d.length === 14) return cnpjOk(d) ? { ok: true, doc: d, tipo: "CNPJ", erro: "" } : { ok: false, doc: d, tipo: "CNPJ", erro: "CNPJ inválido. Confira os números." };
  return { ok: false, doc: d, tipo: null, erro: "Digite o CPF (11 números) ou o CNPJ (14) completo." };
}

const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

// ───── Ícones ─────

const Svg = ({ children, size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const TrashIcon = ({ size }) => <Svg size={size}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></Svg>;
export const PencilIcon = ({ size }) => <Svg size={size}><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" /></Svg>;
const CloseIcon = () => <Svg><path d="M6 6l12 12M18 6 6 18" /></Svg>;

/** Botão de excluir de uma linha: só o ícone de lixeira, com aria-label. */
export function DeleteButton({ label, onClick, disabled, className = "" }) {
  return (
    <button type="button" className={"rec-icon-btn rec-icon-btn--danger " + className} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <TrashIcon />
    </button>
  );
}
/** Botão de editar de uma linha: ícone de lápis, com aria-label. */
export function EditButton({ label, onClick, disabled, className = "" }) {
  return (
    <button type="button" className={"rec-icon-btn " + className} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <PencilIcon />
    </button>
  );
}

// ───── Janela ─────

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Janela modal: superfície branca sobre véu escuro; no celular (até 600px), folha que sobe de baixo.
 * Esc e clique no véu fecham; o foco fica preso dentro e volta a quem abriu. Só existe no DOM enquanto aberta.
 */
export function Modal({ open, onClose, title, description, children, footer, busy = false, size = "md", initialFocus }) {
  const titleId = useId();
  const descId = useId();
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = busy ? () => {} : onClose;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useLayoutEffect(() => {
    if (!open) return undefined;
    const trigger = document.activeElement;
    const node = ref.current;
    const first = (initialFocus && node?.querySelector(initialFocus)) || node?.querySelector("input, textarea, select") || node?.querySelector(FOCUSABLE) || node;
    first?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); closeRef.current?.(); return; }
      if (e.key !== "Tab" || !node) return;
      const items = [...node.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) { e.preventDefault(); return; }
      const [a, z] = [items[0], items[items.length - 1]];
      if (e.shiftKey && (document.activeElement === a || !node.contains(document.activeElement))) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      if (trigger && typeof trigger.focus === "function" && document.contains(trigger)) trigger.focus({ preventScroll: true });
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !mounted) return null;
  return createPortal(
    <div className="rec-root">
      <div className="rec-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) closeRef.current?.(); }}>
        <div ref={ref} className="rec-modal" data-size={size} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descId : undefined} tabIndex={-1} aria-busy={busy || undefined}>
          <header className="rec-head">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="rec-icon-btn rec-close" aria-label="Fechar" onClick={() => closeRef.current?.()} disabled={busy}><CloseIcon /></button>
          </header>
          {description ? <p id={descId} className="rec-desc">{description}</p> : null}
          <div className="rec-body">{children}</div>
          {footer ? <footer className="rec-foot">{footer}</footer> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ───── Campos ─────

export function Field({ label, hint, error, optional, children, id: idIn }) {
  const auto = useId();
  const id = idIn ?? auto;
  const hintId = `${id}-hint`;
  const child = React.Children.only(children);
  return (
    <div className="rec-field" data-invalid={error ? "true" : undefined}>
      <label htmlFor={id}>{label}{optional ? <span className="rec-opt"> · opcional</span> : null}</label>
      {React.cloneElement(child, { id, "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? hintId : undefined })}
      {error ? <p id={hintId} className="rec-hint rec-hint--bad" role="alert">{error}</p> : hint ? <p id={hintId} className="rec-hint">{hint}</p> : null}
    </div>
  );
}

/** Valor em reais digitado como no app do banco: cada dígito entra pela direita (1, 12, 1,23…). Guarda centavos. */
export function MoneyInput({ value, onChange, ...rest }) {
  return (
    <input
      {...rest}
      className="e-input e-num rec-money"
      inputMode="numeric"
      autoComplete="off"
      value={value ? formatBRL(value) : ""}
      placeholder="R$ 0,00"
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10);
        onChange(digits ? Number(digits) : 0);
      }}
    />
  );
}

export function DocInput({ value, onChange, ...rest }) {
  return <input {...rest} className="e-input e-num" inputMode="text" autoComplete="off" spellCheck={false} placeholder="000.000.000-00 ou 00.000.000/0000-00" value={maskDoc(value)} onChange={(e) => onChange(cleanDoc(e.target.value))} />;
}

/** Erro do formulário. Rola até ele: no celular, o rodapé fixo pode escondê-lo. */
export function FormError({ children }) {
  const ref = useRef(null);
  useEffect(() => { if (children) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [children]);
  return children ? <p ref={ref} className="rec-error" role="alert">{children}</p> : null;
}

export function Actions({ onCancel, busy, submitLabel, busyLabel = "Salvando…", form, left }) {
  return (
    <>
      {left ? <div className="rec-foot-left">{left}</div> : null}
      <button type="button" className="e-button e-button--quiet" onClick={onCancel} disabled={busy}>Cancelar</button>
      <button type="submit" form={form} className="e-button" disabled={busy}>{busy ? busyLabel : submitLabel}</button>
    </>
  );
}

/** Campos alterados (para PATCH): só o que mudou em relação ao original. */
function diff(original, next) {
  const out = {};
  for (const [k, v] of Object.entries(next)) if ((original?.[k] ?? null) !== (v ?? null)) out[k] = v;
  return out;
}

// ───── Confirmação de exclusão ─────

/**
 * Confirma uma exclusão. onConfirm é assíncrono; o erro aparece aqui e a janela continua aberta.
 * Uso típico: <ConfirmDelete open title="Excluir a nota?" message="…" onConfirm={() => deleteRecord("nota", id)} onDone={reload} onClose={…} />
 */
export function ConfirmDelete({ open, onClose, title, message, confirmLabel = "Apagar", onConfirm, onDone, children, confirmDisabled = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (open) { setBusy(false); setError(""); } }, [open]);
  const go = async () => {
    setBusy(true); setError("");
    try { const r = await onConfirm(); onDone?.(r); onClose(); } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={title} busy={busy} size="sm" initialFocus=".e-button--quiet"
      footer={<>
        <button type="button" className="e-button e-button--quiet" onClick={onClose} disabled={busy}>Cancelar</button>
        <button type="button" className="e-button rec-danger" onClick={go} disabled={busy || confirmDisabled}><TrashIcon size={16} />{busy ? "Apagando…" : confirmLabel}</button>
      </>}>
      {message ? <p className="rec-text">{message}</p> : null}
      {children}
      <FormError>{error}</FormError>
    </Modal>
  );
}

// ───── Cliente ─────

/**
 * Cadastra ou edita um cliente.
 * - client com id → edita (PATCH só do que mudou); com onDeleted, mostra a lixeira para excluir o cadastro.
 * - sem id → cadastra. Um cliente "só das notas" da carteira (tem key) ou dados vindos do chat chegam preenchidos.
 * onSaved(cliente) recebe o cliente da carteira já com os números das notas.
 */
export function ClientModal({ open, onClose, client, onSaved, onDeleted }) {
  const editing = !!client?.id;
  const original = useMemo(() => ({
    nome: client?.nome ?? "", documento: client?.doc ?? client?.documento ?? "", telefone: client?.telefone ?? "", email: client?.email ?? "", observacao: client?.observacao ?? "",
  }), [client]);
  const [f, setF] = useState(original);
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { if (open) { setF(original); setTouched({}); setError(""); setBusy(false); setConfirming(false); } }, [open, original]);

  const set = (k) => (v) => setF((x) => ({ ...x, [k]: typeof v === "string" ? v : v?.target?.value ?? "" }));
  const doc = checkDoc(f.documento);
  const emailBad = f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim());
  const errs = {
    nome: f.nome.trim().length < 2 ? "Digite o nome do cliente." : "",
    documento: doc.ok ? "" : doc.erro,
    email: emailBad ? "E-mail incompleto." : "",
  };
  const show = (k) => (touched[k] ? errs[k] : "");

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ nome: true, documento: true, email: true });
    if (errs.nome || errs.documento || errs.email) return;
    const data = { nome: f.nome.trim(), documento: doc.doc, telefone: f.telefone.trim() || null, email: f.email.trim() || null, observacao: f.observacao.trim() || null };
    const base = { ...original, documento: checkDoc(original.documento).doc, telefone: original.telefone || null, email: original.email || null, observacao: original.observacao || null };
    const changes = editing ? diff(base, data) : data;
    if (editing && !Object.keys(changes).length) { onClose(); return; }
    setBusy(true); setError("");
    try {
      const saved = editing ? await updateClient(client.id, changes) : await createClient(data);
      onSaved?.(saved); onClose();
    } catch (err) { setError(err.message); setBusy(false); }
  };

  const remove = async () => {
    setBusy(true); setError("");
    try { const r = await deleteClient(client.id); onDeleted?.(r); onClose(); } catch (err) { setError(err.message); setBusy(false); }
  };

  if (confirming) {
    const n = client?.qtdNotas ?? 0;
    return (
      <Modal key="confirm" open={open} onClose={() => setConfirming(false)} title={`Excluir ${client.nome}?`} busy={busy} size="sm" initialFocus=".e-button--quiet"
        footer={<>
          <button type="button" className="e-button e-button--quiet" onClick={() => setConfirming(false)} disabled={busy}>Voltar</button>
          <button type="button" className="e-button rec-danger" onClick={remove} disabled={busy}><TrashIcon size={16} />{busy ? "Apagando…" : "Apagar cadastro"}</button>
        </>}>
        <p className="rec-text">{n ? `O cadastro sai da sua lista. ${n === 1 ? "A nota dele continua" : `As ${n} notas dele continuam`} no seu faturamento e contando para o teto.` : "O cadastro sai da sua lista. Não há notas dele registradas."}</p>
        <FormError>{error}</FormError>
      </Modal>
    );
  }

  return (
    <Modal key="form" open={open} onClose={onClose} busy={busy}
      title={editing ? "Editar cliente" : client?.key ? "Cadastrar cliente" : "Novo cliente"}
      description={!editing && client?.key ? "Este cliente já aparece nas suas notas. Cadastrar guarda os contatos dele." : undefined}
      footer={<Actions form="rec-client" onCancel={onClose} busy={busy} submitLabel={editing ? "Salvar" : "Cadastrar"}
        left={editing && onDeleted ? <DeleteButton label={`Excluir o cadastro de ${client.nome}`} onClick={() => setConfirming(true)} disabled={busy} /> : null} />}>
      <form id="rec-client" className="rec-form" onSubmit={submit} noValidate>
        <Field label="Nome" error={show("nome")}>
          <input className="e-input" value={f.nome} onChange={set("nome")} onBlur={() => setTouched((t) => ({ ...t, nome: true }))} autoComplete="off" maxLength={200} placeholder="Nome da pessoa ou da empresa" />
        </Field>
        <Field label="CPF ou CNPJ" optional error={show("documento")} hint={doc.ok && doc.tipo ? `${doc.tipo} válido` : editing ? "Mudar o documento atualiza as notas deste cliente." : "Com o documento, as notas se ligam ao cliente certo."}>
          <DocInput value={f.documento} onChange={set("documento")} onBlur={() => setTouched((t) => ({ ...t, documento: true }))} />
        </Field>
        <div className="rec-row">
          <Field label="Telefone" optional>
            <input className="e-input e-num" type="tel" inputMode="tel" value={f.telefone} onChange={set("telefone")} autoComplete="off" maxLength={30} placeholder="(21) 99999-0000" />
          </Field>
          <Field label="E-mail" optional error={show("email")}>
            <input className="e-input" type="email" inputMode="email" value={f.email} onChange={set("email")} onBlur={() => setTouched((t) => ({ ...t, email: true }))} autoComplete="off" maxLength={200} placeholder="nome@exemplo.com" />
          </Field>
        </div>
        <Field label="Observação" optional>
          <textarea className="e-input rec-textarea" rows={3} value={f.observacao} onChange={set("observacao")} maxLength={500} placeholder="Ex.: prefere PIX, pagar até o dia 10" />
        </Field>
        <FormError>{error}</FormError>
      </form>
    </Modal>
  );
}

// ───── Nota ─────

/**
 * Lança uma nota já emitida (POST) ou corrige uma nota (PATCH do que mudou).
 * - nota com id → edita; initial → valores para começar (ex.: vindos do chat).
 * - clients: carteira (getClients) para sugerir o cliente; escolher um cadastrado liga a nota ao cadastro.
 * onSaved({ nota, limite? }): limite vem só ao criar.
 */
export function NotaModal({ open, onClose, nota, initial, clients = [], onSaved, onDeleted }) {
  const editing = !!nota?.id;
  const listId = useId();
  const original = useMemo(() => {
    const src = nota ?? initial ?? {};
    return { tomadorNome: src.tomadorNome ?? "", tomadorDoc: src.tomadorDoc ?? "", descricao: src.descricao ?? "", valor: src.valor ?? 0,
      dataEmissao: src.dataEmissao ?? todayIso(), vencimento: src.vencimento ?? "", pago: !!src.pago };
  }, [nota, initial]);
  const [f, setF] = useState(original);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dup, setDup] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { if (open) { setF(original); setTouched(false); setError(""); setBusy(false); setDup(false); setConfirming(false); } }, [open, original]);

  const set = (k) => (v) => { setDup(false); setF((x) => ({ ...x, [k]: v?.target ? (v.target.type === "checkbox" ? v.target.checked : v.target.value) : v })); };
  const cadastrado = clients.find((c) => c.cadastrado && norm(c.nome) === norm(f.tomadorNome));
  const pickName = (e) => {
    const nome = e.target.value;
    const c = clients.find((x) => norm(x.nome) === norm(nome));
    setDup(false);
    setF((x) => ({ ...x, tomadorNome: nome, ...(c && c.doc && !x.tomadorDoc ? { tomadorDoc: c.doc } : {}) }));
  };
  const doc = checkDoc(f.tomadorDoc);
  const errs = {
    tomadorNome: f.tomadorNome.trim() ? "" : "Para quem foi a nota?",
    tomadorDoc: doc.ok ? "" : doc.erro,
    descricao: f.descricao.trim() ? "" : "Descreva o serviço.",
    valor: f.valor > 0 ? "" : "Digite o valor.",
    dataEmissao: f.dataEmissao ? "" : "Informe a data.",
    vencimento: f.vencimento && f.dataEmissao && f.vencimento < f.dataEmissao ? "O vencimento não pode ser antes da emissão." : "",
  };
  const show = (k) => (touched ? errs[k] : "");

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (Object.values(errs).some(Boolean)) return;
    setBusy(true); setError("");
    try {
      if (editing) {
        const next = { tomadorNome: f.tomadorNome.trim(), tomadorDoc: doc.doc, descricao: f.descricao.trim(), valor: f.valor, dataEmissao: f.dataEmissao, ...(f.vencimento ? { vencimento: f.vencimento } : {}) };
        const changes = diff({ ...original, tomadorDoc: checkDoc(original.tomadorDoc).doc }, next);
        if (!Object.keys(changes).length) { onClose(); return; }
        onSaved?.({ nota: await updateNota(nota.id, changes) });
      } else {
        const body = {
          dataEmissao: f.dataEmissao, descricao: f.descricao.trim(), valor: f.valor,
          ...(cadastrado?.id && (!doc.doc || doc.doc === cadastrado.doc) ? { clienteId: cadastrado.id } : { tomadorNome: f.tomadorNome.trim(), tomadorDoc: doc.doc }),
          ...(f.vencimento ? { vencimento: f.vencimento } : {}), ...(f.pago ? { pago: true } : {}), ...(dup ? { permitirDuplicata: true } : {}),
        };
        onSaved?.(await createNota(body));
      }
      onClose();
    } catch (err) {
      if (err.code === "POSSIBLE_DUPLICATE") { setDup(true); setError("Já existe uma nota igual (mesmo cliente, valor e data). Se for outra, registre mesmo assim."); }
      else setError(err.message);
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true); setError("");
    try { await deleteRecord("nota", nota.id); onDeleted?.(nota); onClose(); } catch (err) { setError(err.message); setBusy(false); }
  };

  if (confirming) {
    return (
      <Modal key="confirm" open={open} onClose={() => setConfirming(false)} title="Excluir esta nota?" busy={busy} size="sm" initialFocus=".e-button--quiet"
        footer={<>
          <button type="button" className="e-button e-button--quiet" onClick={() => setConfirming(false)} disabled={busy}>Voltar</button>
          <button type="button" className="e-button rec-danger" onClick={remove} disabled={busy}><TrashIcon size={16} />{busy ? "Apagando…" : "Apagar nota"}</button>
        </>}>
        <p className="rec-text">A nota de <b className="e-num">{formatBRL(nota.valor)}</b> para {nota.tomadorNome} sai do faturamento e deixa de contar para o teto.</p>
        <FormError>{error}</FormError>
      </Modal>
    );
  }

  return (
    <Modal key="form" open={open} onClose={onClose} busy={busy}
      title={editing ? "Corrigir nota" : "Lançar nota emitida"}
      description={editing ? undefined : "Para uma nota que você já emitiu fora do Emprio. Ela entra no faturamento e conta para o teto."}
      footer={<Actions form="rec-nota" onCancel={onClose} busy={busy} submitLabel={editing ? "Salvar" : dup ? "Registrar mesmo assim" : "Registrar nota"}
        left={editing && onDeleted ? <DeleteButton label="Excluir esta nota" onClick={() => setConfirming(true)} disabled={busy} /> : null} />}>
      <form id="rec-nota" className="rec-form" onSubmit={submit} noValidate>
        <Field label="Cliente" error={show("tomadorNome")} hint={cadastrado ? "Cliente cadastrado" : undefined}>
          <input className="e-input" list={listId} value={f.tomadorNome} onChange={pickName} autoComplete="off" maxLength={200} placeholder="Nome do cliente" />
        </Field>
        <datalist id={listId}>{clients.map((c) => <option key={c.key} value={c.nome} />)}</datalist>
        <Field label="CPF ou CNPJ do cliente" optional error={show("tomadorDoc")} hint={doc.ok && doc.tipo ? `${doc.tipo} válido` : undefined}>
          <DocInput value={f.tomadorDoc} onChange={set("tomadorDoc")} />
        </Field>
        <Field label="Serviço" error={show("descricao")}>
          <input className="e-input" value={f.descricao} onChange={set("descricao")} autoComplete="off" maxLength={400} placeholder="Ex.: instalação de chuveiro" />
        </Field>
        <Field label="Valor" error={show("valor")}>
          <MoneyInput value={f.valor} onChange={set("valor")} />
        </Field>
        <div className="rec-row">
          <Field label="Emissão" error={show("dataEmissao")}>
            <input className="e-input e-num" type="date" value={f.dataEmissao} onChange={set("dataEmissao")} />
          </Field>
          <Field label="Vencimento" optional error={show("vencimento")} hint={!f.vencimento && !editing ? "Em branco: 7 dias depois." : undefined}>
            <input className="e-input e-num" type="date" value={f.vencimento} min={f.dataEmissao || undefined} onChange={set("vencimento")} />
          </Field>
        </div>
        {editing ? null : (
          <label className="rec-check">
            <input type="checkbox" checked={f.pago} onChange={set("pago")} />
            <span>O cliente já pagou</span>
          </label>
        )}
        <FormError>{error}</FormError>
      </form>
    </Modal>
  );
}

// ───── Despesa ─────

/** Lança (POST) ou corrige (PATCH) uma despesa. onSaved({ despesa }). */
export function DespesaModal({ open, onClose, despesa, initial, onSaved, onDeleted }) {
  const editing = !!despesa?.id;
  const original = useMemo(() => {
    const src = despesa ?? initial ?? {};
    return { fornecedorNome: src.fornecedorNome ?? "", fornecedorDoc: src.fornecedorDoc ?? "", descricao: src.descricao ?? "", valor: src.valor ?? 0, data: src.data ?? todayIso() };
  }, [despesa, initial]);
  const [f, setF] = useState(original);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dup, setDup] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { if (open) { setF(original); setTouched(false); setError(""); setBusy(false); setDup(false); setConfirming(false); } }, [open, original]);

  const set = (k) => (v) => { setDup(false); setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v })); };
  const doc = checkDoc(f.fornecedorDoc);
  const errs = {
    fornecedorNome: f.fornecedorNome.trim() ? "" : "De quem você comprou?",
    fornecedorDoc: doc.ok ? "" : doc.erro,
    descricao: f.descricao.trim() ? "" : "Descreva a despesa.",
    valor: f.valor > 0 ? "" : "Digite o valor.",
    data: f.data ? "" : "Informe a data.",
  };
  const show = (k) => (touched ? errs[k] : "");

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (Object.values(errs).some(Boolean)) return;
    const next = { fornecedorNome: f.fornecedorNome.trim(), fornecedorDoc: doc.doc, descricao: f.descricao.trim(), valor: f.valor, data: f.data };
    setBusy(true); setError("");
    try {
      if (editing) {
        const changes = diff({ ...original, fornecedorDoc: checkDoc(original.fornecedorDoc).doc }, next);
        if (!Object.keys(changes).length) { onClose(); return; }
        onSaved?.({ despesa: await updateDespesa(despesa.id, changes) });
      } else {
        onSaved?.(await createDespesa({ ...next, ...(dup ? { permitirDuplicata: true } : {}) }));
      }
      onClose();
    } catch (err) {
      if (err.code === "POSSIBLE_DUPLICATE") { setDup(true); setError("Já existe uma despesa igual (mesmo fornecedor, valor e data). Se for outra, registre mesmo assim."); }
      else setError(err.message);
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true); setError("");
    try { await deleteRecord("despesa", despesa.id); onDeleted?.(despesa); onClose(); } catch (err) { setError(err.message); setBusy(false); }
  };

  if (confirming) {
    return (
      <Modal key="confirm" open={open} onClose={() => setConfirming(false)} title="Excluir esta despesa?" busy={busy} size="sm" initialFocus=".e-button--quiet"
        footer={<>
          <button type="button" className="e-button e-button--quiet" onClick={() => setConfirming(false)} disabled={busy}>Voltar</button>
          <button type="button" className="e-button rec-danger" onClick={remove} disabled={busy}><TrashIcon size={16} />{busy ? "Apagando…" : "Apagar despesa"}</button>
        </>}>
        <p className="rec-text">A despesa de <b className="e-num">{formatBRL(despesa.valor)}</b> com {despesa.fornecedorNome} sai dos seus registros.</p>
        <FormError>{error}</FormError>
      </Modal>
    );
  }

  return (
    <Modal key="form" open={open} onClose={onClose} busy={busy} title={editing ? "Corrigir despesa" : "Nova despesa"}
      footer={<Actions form="rec-despesa" onCancel={onClose} busy={busy} submitLabel={editing ? "Salvar" : dup ? "Registrar mesmo assim" : "Registrar despesa"}
        left={editing && onDeleted ? <DeleteButton label="Excluir esta despesa" onClick={() => setConfirming(true)} disabled={busy} /> : null} />}>
      <form id="rec-despesa" className="rec-form" onSubmit={submit} noValidate>
        <Field label="Fornecedor" error={show("fornecedorNome")}>
          <input className="e-input" value={f.fornecedorNome} onChange={set("fornecedorNome")} autoComplete="off" maxLength={200} placeholder="Ex.: Casa do Eletricista" />
        </Field>
        <Field label="CPF ou CNPJ do fornecedor" optional error={show("fornecedorDoc")} hint={doc.ok && doc.tipo ? `${doc.tipo} válido` : undefined}>
          <DocInput value={f.fornecedorDoc} onChange={set("fornecedorDoc")} />
        </Field>
        <Field label="Descrição" error={show("descricao")}>
          <input className="e-input" value={f.descricao} onChange={set("descricao")} autoComplete="off" maxLength={400} placeholder="Ex.: fios e disjuntores" />
        </Field>
        <div className="rec-row">
          <Field label="Valor" error={show("valor")}>
            <MoneyInput value={f.valor} onChange={set("valor")} />
          </Field>
          <Field label="Data" error={show("data")}>
            <input className="e-input e-num" type="date" value={f.data} onChange={set("data")} />
          </Field>
        </div>
        <FormError>{error}</FormError>
      </form>
    </Modal>
  );
}
