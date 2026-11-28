"use client";
// Menu "@" do composer: a pessoa cita documentos dela (aba Documentos) e eles vão junto da mensagem.
// A busca usa GET /api/documentos?filtro=todos&q=...; os salvos aparecem primeiro, depois os mais recentes.
import React, { useEffect, useRef, useState } from "react";
import { listDocumentos } from "./api";
import { CATEGORIAS } from "./Documentos";

export const MAX_MENCOES = 3;
const CATEGORIA = Object.fromEntries(CATEGORIAS);

const IMAGE = "M4 5h16v14H4ZM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM4 17l5-5 4 4 3-3 4 4";
const PDF = "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M9 13h6M9 17h4";
const XML = "m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14";
const OTHER = "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6";
const iconPath = (mime = "") => (/^image\//.test(mime) ? IMAGE : mime === "application/pdf" ? PDF : /xml/.test(mime) ? XML : OTHER);

export const DocIcon = ({ mime, size = 16 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPath(mime)} /></svg>
);

/** Título curto que fica no texto da mensagem depois do "@". */
export const tituloCurto = (d) => (d.titulo || d.nome || "documento").replace(/\s+/g, " ").trim().slice(0, 28).trim();

/** O "@token" sob o cursor: começa no início ou depois de espaço e não tem espaço até o cursor. null se não há. */
export function tokenArroba(value, caret) {
  const antes = value.slice(0, caret);
  const i = antes.lastIndexOf("@");
  if (i < 0) return null;
  if (i > 0 && !/\s/.test(antes[i - 1])) return null;
  const query = antes.slice(i + 1);
  if (/\s/.test(query)) return null;
  return { start: i, query };
}

const dataCurta = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "America/Sao_Paulo" }) : "");

/** Busca com espera de 150 ms. Devolve { items, loading }. Salvos primeiro (a ordem entre iguais, do servidor, é a mais recente). */
export function useDocumentosBusca(open, query, excluir) {
  const [state, setState] = useState({ items: [], loading: false, done: false });
  const seq = useRef(0);
  useEffect(() => {
    if (!open) { setState({ items: [], loading: false, done: false }); return undefined; }
    const mine = ++seq.current;
    setState((s) => ({ ...s, loading: true }));
    const t = setTimeout(() => {
      listDocumentos({ filtro: "todos", q: query || undefined, limit: 30 })
        .then((r) => {
          if (mine !== seq.current) return;
          const docs = r.documentos ?? [];
          setState({ items: [...docs.filter((d) => d.salvo), ...docs.filter((d) => !d.salvo)], loading: false, done: true });
        })
        .catch(() => { if (mine === seq.current) setState({ items: [], loading: false, done: true }); });
    }, 150);
    return () => clearTimeout(t);
  }, [open, query]);
  return { ...state, items: state.items.filter((d) => !excluir.includes(d.id)) };
}

/** Lista de documentos acima do composer. O foco fica no campo de texto: aqui só se mostra e se clica. */
export default function MentionMenu({ items, loading, done, active, full, onPick, onHover }) {
  const list = useRef(null);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [active, items]);
  return (
    <div className="mention" data-testid="mention-menu">
      {full ? (
        <p className="mention-empty" role="status">Você pode citar até {MAX_MENCOES} documentos por mensagem.</p>
      ) : items.length ? (
        <ul ref={list} id="mention-list" role="listbox" aria-label="Documentos">
          {items.map((d, i) => (
            <li key={d.id} id={`mention-opt-${i}`} role="option" aria-selected={i === active} data-active={i === active || undefined}
              onMouseDown={(e) => e.preventDefault()} onMouseMove={() => onHover(i)} onClick={() => onPick(d)}>
              <span className="mention-icon"><DocIcon mime={d.mime} /></span>
              <span className="mention-title">{d.titulo || d.nome}</span>
              <span className="mention-meta">{d.categoria ? CATEGORIA[d.categoria] : ""}{d.categoria ? " · " : ""}<span className="e-num">{dataCurta(d.created_at)}</span></span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mention-empty" role="status">{loading || !done ? "Buscando…" : "Nenhum documento. Envie arquivos no chat ou na aba Documentos."}</p>
      )}
    </div>
  );
}

/** Documentos citados na mensagem enviada: chips que abrem o arquivo. */
export function MessageDocs({ docs }) {
  if (!docs?.length) return null;
  return (
    <div className="msg-docs">
      {docs.map((d) => (
        <a key={d.id} className="ref-chip ref-link" href={`/api/anexos/${encodeURIComponent(d.id)}`} target="_blank" rel="noreferrer" title={d.nome}>
          <DocIcon mime={d.mime} size={14} /><span>{d.titulo || d.nome}</span>
        </a>
      ))}
    </div>
  );
}

/** Documentos citados no composer, com X para tirar. */
export function RefChips({ docs, onRemove }) {
  if (!docs.length) return null;
  return (
    <div className="attachments refs" aria-label="Documentos citados">
      {docs.map((d) => (
        <span key={d.id} className="ref-chip" title={d.nome}>
          <DocIcon mime={d.mime} size={14} /><span>{d.titulo || d.nome}</span>
          <button type="button" className="ref-x" aria-label={`Tirar ${d.titulo || d.nome}`} onClick={() => onRemove(d.id)}>
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </span>
      ))}
    </div>
  );
}
