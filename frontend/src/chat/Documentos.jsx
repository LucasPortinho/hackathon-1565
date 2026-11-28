"use client";
// Aba Documentos: os arquivos que a pessoa mandou no chat e os que enviou direto. Salvar guarda no Emprio
// (o arquivo sobrevive à conversa). Os bytes ficam no armazenamento privado; aqui só a lista e as ações.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./documentos.css";
import { ACCEPT_FILES, deleteDocumento, listDocumentos, patchDocumento, readAttachment, uploadDocumento } from "./api";
import { Actions, ConfirmDelete, Field, FormError, Modal } from "./Records";

export const CATEGORIAS = [
  ["nota_emitida", "Nota emitida"],
  ["nota_recebida", "Nota recebida"],
  ["recibo", "Recibo"],
  ["carta_notificacao", "Carta ou notificação"],
  ["das_comprovante", "Comprovante do DAS"],
  ["contrato", "Contrato"],
  ["outro", "Outro"],
];
const CATEGORIA = Object.fromEntries(CATEGORIAS);
const PAGE = 30;

const Svg = ({ d, size = 18, fill = "none" }) => <svg viewBox="0 0 24 24" width={size} height={size} fill={fill} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const BOOKMARK = "M6 4h12a1 1 0 0 1 1 1v16l-7-4-7 4V5a1 1 0 0 1 1-1Z";
export const Bookmark = ({ filled, size }) => <Svg d={BOOKMARK} size={size} fill={filled ? "currentColor" : "none"} />;
const PENCIL = "M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4";
const TRASH = "M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3";
const DOWNLOAD = "M12 4v11M7 11l5 5 5-5M5 20h14";
const UPLOAD = "M12 16V5M7 9l5-5 5 5M5 20h14";
const FILE = "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M9 13h6M9 17h4";
const SEARCH = "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.3-4.3";

const size = (n) => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const day = (iso) => new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" }).replace(/\./g, "");
const anexoUrl = (id) => `/api/anexos/${encodeURIComponent(id)}`;
const extOf = (nome) => (nome.split(".").pop() || "").slice(0, 4).toUpperCase();
const nameOf = (d) => d.titulo || d.nome;

/* Cache em memória por consulta: voltar à aba mostra a última lista na hora e atualiza em segundo plano. */
const cache = new Map();
export function invalidateDocumentos() { cache.clear(); }

function Thumb({ d }) {
  const [broken, setBroken] = useState(false);
  const isImg = /^image\//.test(d.mime);
  return (
    <a className="doc-thumb" href={anexoUrl(d.id)} target="_blank" rel="noreferrer" aria-label={`Abrir ${nameOf(d)}`} tabIndex={-1}>
      {isImg && !broken
        ? <img src={anexoUrl(d.id)} alt="" loading="lazy" onError={() => setBroken(true)} />
        : <span className="doc-type"><Svg d={FILE} size={30} /><b>{extOf(d.nome) || "ARQ"}</b></span>}
    </a>
  );
}

function Card({ d, busy, onToggle, onEdit, onDelete, onOpenConversation }) {
  const name = nameOf(d);
  return (
    <article className="doc-card" data-saved={d.salvo ? "true" : undefined}>
      <Thumb d={d} />
      <div className="doc-body">
        <a className="doc-name" href={anexoUrl(d.id)} target="_blank" rel="noreferrer" title={d.nome}>{name}</a>
        <p className="doc-meta">
          {d.categoria ? <span className="doc-cat">{CATEGORIA[d.categoria]}</span> : null}
          <span className="e-num">{day(d.created_at)} · {size(d.tamanho)}</span>
        </p>
        {d.conversationId && d.conversationTitle
          ? <button type="button" className="doc-from" onClick={() => onOpenConversation?.(d.conversationId)} title={d.conversationTitle}>do chat: {d.conversationTitle}</button>
          : d.origem === "upload" ? <span className="doc-from doc-from--plain">enviado por você</span> : <span className="doc-from doc-from--plain">conversa apagada</span>}
        {d.observacao ? <p className="doc-note">{d.observacao}</p> : null}
      </div>
      <div className="doc-actions">
        {!d.salvo ? (
          <button type="button" className="e-button e-button--sm e-button--quiet doc-save" disabled={busy} onClick={() => onToggle(d)}><Bookmark size={15} />Salvar no Emprio</button>
        ) : d.origem !== "upload" ? (
          <button type="button" className="d-del doc-on" disabled={busy} onClick={() => onToggle(d)} aria-label={`Tirar ${name} dos salvos`} title="Salvo. Toque para tirar dos salvos"><Bookmark filled size={17} /></button>
        ) : <span className="doc-saved-tag">Salvo</span>}
        <span className="doc-spacer" />
        <button type="button" className="d-del d-edit" onClick={() => onEdit(d)} aria-label={`Editar ${name}`} title="Editar"><Svg d={PENCIL} size={16} /></button>
        <a className="d-del d-edit" href={anexoUrl(d.id)} download={d.nome} aria-label={`Baixar ${name}`} title="Baixar"><Svg d={DOWNLOAD} size={17} /></a>
        <button type="button" className="d-del" disabled={busy} onClick={() => onDelete(d)} aria-label={`Apagar ${name}`} title="Apagar"><Svg d={TRASH} size={17} /></button>
      </div>
    </article>
  );
}

function EditModal({ doc, onClose, onSaved }) {
  const [f, setF] = useState({ titulo: "", categoria: "", observacao: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (doc) { setF({ titulo: doc.titulo ?? "", categoria: doc.categoria ?? "", observacao: doc.observacao ?? "" }); setError(""); setBusy(false); }
  }, [doc]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const r = await patchDocumento(doc.id, { titulo: f.titulo.trim() || null, categoria: f.categoria || null, observacao: f.observacao.trim() || null });
      onSaved(r.documento); onClose();
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <Modal open={!!doc} onClose={onClose} busy={busy} title="Editar documento" description={doc ? `Arquivo: ${doc.nome}` : undefined}
      footer={<Actions form="doc-edit" onCancel={onClose} busy={busy} submitLabel="Salvar" />}>
      <form id="doc-edit" className="rec-form" onSubmit={submit} noValidate>
        <Field label="Título">
          <input className="e-input" value={f.titulo} onChange={set("titulo")} maxLength={200} autoComplete="off" placeholder={doc?.nome ?? "Nome do documento"} />
        </Field>
        <Field label="Categoria">
          <select className="e-input" value={f.categoria} onChange={set("categoria")}>
            <option value="">Sem categoria</option>
            {CATEGORIAS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </Field>
        <Field label="Observação" optional>
          <textarea className="e-input rec-textarea" rows={3} value={f.observacao} onChange={set("observacao")} maxLength={1000} placeholder="Ex.: mandar para o contador no fim do mês" />
        </Field>
        <FormError>{error}</FormError>
      </form>
    </Modal>
  );
}

export default function Documentos({ onOpenConversation }) {
  const [filtro, setFiltro] = useState("salvos");
  const [categoria, setCategoria] = useState("");
  const [q, setQ] = useState("");
  const [qNow, setQNow] = useState(""); // busca já aplicada (espera a pessoa parar de digitar)
  const key = `${filtro}|${categoria}|${qNow}`;
  const [state, setState] = useState(() => cache.get(key) ?? null);
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  // Toast: confirmações somem sozinhas; erro fica até fechar.
  const [noticeBad, setNoticeBad] = useState(false);
  useEffect(() => {
    if (!notice || noticeBad) return;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice, noticeBad]);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef(null);
  const seq = useRef(0);

  useEffect(() => { const t = setTimeout(() => setQNow(q.trim()), 250); return () => clearTimeout(t); }, [q]);

  const load = useCallback(() => {
    const mine = ++seq.current;
    setError("");
    listDocumentos({ filtro, categoria: categoria || undefined, q: qNow || undefined, limit: PAGE })
      .then((r) => { if (mine === seq.current) { cache.set(key, r); setState(r); } })
      .catch((e) => { if (mine === seq.current) setError(e.message); });
  }, [filtro, categoria, qNow, key]);
  // Ao trocar de filtro, mostra o que já se sabe dele (ou o esqueleto) e atualiza.
  useEffect(() => { setState(cache.get(key) ?? null); load(); }, [key, load]);

  const loadMore = async () => {
    setMore(true);
    try {
      const r = await listDocumentos({ filtro, categoria: categoria || undefined, q: qNow || undefined, limit: PAGE, offset: state.documentos.length });
      setState((s) => ({ ...r, documentos: [...s.documentos, ...r.documentos.filter((d) => !s.documentos.some((x) => x.id === d.id))] }));
    } catch (e) { setError(e.message); } finally { setMore(false); }
  };

  const touch = (updated) => {
    invalidateDocumentos();
    setState((s) => {
      if (!s) return s;
      const keep = filtro === "todos" || updated.salvo;
      const documentos = keep ? s.documentos.map((d) => (d.id === updated.id ? updated : d)) : s.documentos.filter((d) => d.id !== updated.id);
      return { ...s, documentos, total: keep ? s.total : Math.max(0, s.total - 1) };
    });
  };
  const toggle = async (d) => {
    setBusy(d.id); setNotice("");
    try { touch((await patchDocumento(d.id, { salvo: !d.salvo })).documento); if (!d.salvo) { setNoticeBad(false); setNotice("Salvo em Documentos."); } }
    catch (e) { setNoticeBad(true); setNotice(e.message); } finally { setBusy(""); }
  };
  const afterDelete = (d) => {
    invalidateDocumentos();
    setState((s) => ({ ...s, documentos: s.documentos.filter((x) => x.id !== d.id), total: Math.max(0, s.total - 1) }));
  };
  const upload = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setUploading(true); setNotice("");
    try {
      const { anexo } = await readAttachment(f);
      await uploadDocumento(anexo);
      invalidateDocumentos();
      setNoticeBad(false); setNotice(`"${f.name}" foi salvo em Documentos.`);
      if (filtro !== "salvos") setFiltro("salvos"); else load();
    } catch (err) { setNoticeBad(true); setNotice(err.message); } finally { setUploading(false); }
  };

  const list = state?.documentos ?? [];
  const filtered = !!(categoria || qNow);
  return (
    <div className="d-scroll">
      <div className="d-wrap e-view doc-wrap">
        <div className="doc-bar">
          <div className="doc-seg" role="group" aria-label="Quais documentos mostrar">
            <button type="button" aria-pressed={filtro === "salvos"} onClick={() => setFiltro("salvos")}>Salvos</button>
            <button type="button" aria-pressed={filtro === "todos"} onClick={() => setFiltro("todos")}>Todos do chat</button>
          </div>
          <label className="doc-search">
            <Svg d={SEARCH} size={16} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por título ou nome" aria-label="Buscar documentos" maxLength={100} />
          </label>
          <input ref={fileInput} type="file" hidden accept={ACCEPT_FILES} onChange={upload} />
          <button type="button" className="e-button e-button--sm doc-up" disabled={uploading} onClick={() => fileInput.current?.click()}><Svg d={UPLOAD} size={16} />{uploading ? "Enviando…" : "Enviar documento"}</button>
        </div>
        <div className="doc-chips" role="group" aria-label="Categoria">
          <button type="button" aria-pressed={!categoria} onClick={() => setCategoria("")}>Todas</button>
          {CATEGORIAS.map(([k, label]) => <button key={k} type="button" aria-pressed={categoria === k} onClick={() => setCategoria(categoria === k ? "" : k)}>{label}</button>)}
        </div>

        {/* No body: a animação de entrada da tela criaria um bloco de contenção para o position: fixed. */}
        {notice && typeof document !== "undefined" ? createPortal(
          <div className="doc-toast" role={noticeBad ? "alert" : "status"} data-tone={noticeBad ? "bad" : undefined}>
            {noticeBad ? null : <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>}
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")} aria-label="Fechar aviso">Fechar</button>
          </div>, document.body) : null}
        {error ? <div className="d-fail" role="alert"><span>{error}</span><button type="button" className="e-btn e-tile d-btn d-btn-sec" onClick={load}>Tentar de novo</button></div> : null}

        {!state && !error ? (
          <div className="doc-grid" aria-busy="true" aria-label="Carregando">{Array.from({ length: 6 }, (_, i) => <div key={i} className="d-skel doc-skel" />)}</div>
        ) : state && list.length === 0 ? (
          <div className="doc-empty">
            {filtered ? <p>Nenhum documento encontrado com esses filtros.</p>
              : filtro === "salvos" ? <p>Nenhum documento salvo ainda. Os arquivos que você manda no chat aparecem em &lsquo;Todos do chat&rsquo;, e você pode salvá-los aqui.</p>
              : <p>Nenhum arquivo enviado no chat ainda. Quando você mandar uma foto, PDF ou XML, ele aparece aqui.</p>}
            <div className="doc-empty-cta">
              <button type="button" className="e-button e-button--sm" disabled={uploading} onClick={() => fileInput.current?.click()}><Svg d={UPLOAD} size={16} />Enviar documento</button>
              {filtro === "salvos" && !filtered ? <button type="button" className="e-button e-button--sm e-button--quiet" onClick={() => setFiltro("todos")}>Ver todos do chat</button> : null}
            </div>
          </div>
        ) : state ? (
          <>
            <div className="doc-grid">
              {list.map((d) => (
                <Card key={d.id} d={d} busy={busy === d.id} onToggle={toggle} onEdit={setEditing} onDelete={setDeleting} onOpenConversation={onOpenConversation} />
              ))}
            </div>
            {state.total > list.length ? (
              <div className="doc-more"><button type="button" className="e-button e-button--sm e-button--quiet" disabled={more} onClick={loadMore}>{more ? "Carregando…" : `Mostrar mais (${state.total - list.length})`}</button></div>
            ) : null}
          </>
        ) : null}
      </div>

      <EditModal doc={editing} onClose={() => setEditing(null)} onSaved={touch} />
      <ConfirmDelete open={!!deleting} onClose={() => setDeleting(null)} title="Apagar este documento?"
        message={deleting ? `${nameOf(deleting)} sai do Emprio e o arquivo é apagado de vez. ${deleting.conversationId ? "A conversa continua, mas sem o arquivo." : ""}` : ""}
        confirmLabel="Apagar documento" onConfirm={() => deleteDocumento(deleting.id)} onDone={() => afterDelete(deleting)} />
    </div>
  );
}
