"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import "./chat.css";
import Answer from "./Answer";
import Logo from "../landing/sections/Logo";
import { Painel, Financas, Conta, invalidatePanels, prefetchPanels } from "./Panels";
import { ACCEPT_FILES, deleteConversation, patchDocumento, getConversation, getMe, getPrivacy, listConversations, getUso, readAttachment, saveDecision, sendMessage } from "./api";
import Privacy from "./Privacy";
import { ConfirmDelete } from "./Records";
import Documentos, { Bookmark, invalidateDocumentos } from "./Documentos";
import MentionMenu, { MAX_MENCOES, MessageDocs, RefChips, tituloCurto, tokenArroba, useDocumentosBusca } from "./Mencoes";

const SUGGESTIONS = [
  ["Quanto falta pro teto?", "Meu faturamento do ano", "M3 3v18h18M7 15l4-4 3 3 5-6"],
  ["Quem está me devendo?", "E preparar a cobrança", "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 11h-6"],
  ["Quanto é o DAS?", "Valor e vencimento", "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"],
  ["Posso emitir Nota Carioca?", "Regra do Rio", "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M9 13h6M9 17h4"],
];
const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };
const VIEWS = {
  painel: ["Painel", "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"],
  financas: ["Finanças", "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"],
  documentos: ["Documentos", "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"],
  conta: ["Conta", "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10"],
};
const Icon = ({ d, size = 18 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const PLUS = "M12 5v14M5 12h14";
const AT = "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1";
export const initials = (nome = "") => nome.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
const fromServer = (m) => (m.role === "user"
  ? { id: m.id, role: "user", text: m.text, hasAttachment: m.hasAttachment, anexo: m.anexo ?? undefined, documentos: m.documentos ?? [] }
  : { id: m.id, role: "ai", data: m.data, decided: m.decided ?? {} });

const fileSize = (n) => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const anexoUrl = (id) => `/api/anexos/${encodeURIComponent(id)}`;

/** "Salvar em Documentos" sob o arquivo de uma mensagem enviada: guarda o arquivo na aba Documentos (sobrevive à conversa). */
function SaveToDocs({ anexo }) {
  const [state, setState] = useState(anexo.salvo ? "saved" : "idle"); // idle | busy | saved | error
  const save = async () => {
    setState("busy");
    try { await patchDocumento(anexo.id, { salvo: true }); invalidateDocumentos(); setState("saved"); }
    catch { setState("error"); }
  };
  if (state === "saved") return <span className="msg-save" data-saved="true"><Bookmark filled size={14} />Salvo</span>;
  return (
    <>
      <button type="button" className="msg-save" disabled={state === "busy"} onClick={save}><Bookmark size={14} />{state === "busy" ? "Salvando…" : "Salvar em Documentos"}</button>
      {state === "error" ? <span className="msg-save-err" role="alert">Não deu para salvar. Tente de novo.</span> : null}
    </>
  );
}

/** Arquivo de uma mensagem enviada: miniatura (foto) ou cartão com ícone, nome e tamanho. Abre em outra aba. */
function MessageFile({ m }) {
  const a = m.anexo;
  if (a) {
    const file = /^image\//.test(a.mime) ? (
      <a className="att-link att-thumb" href={anexoUrl(a.id)} target="_blank" rel="noreferrer" aria-label={`Abrir ${a.nome}`}><img src={m.preview ?? anexoUrl(a.id)} alt={a.nome} loading="lazy" /></a>
    ) : (
      <a className="att-chip att-link" href={anexoUrl(a.id)} target="_blank" rel="noreferrer" title={a.nome}>
        <span className="att-icon" aria-hidden="true"><Icon d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M9 13h6M9 17h4" size={20} /></span>
        <span className="att-text"><b>{a.nome}</b><small>{fileSize(a.tamanho)}</small></span>
      </a>
    );
    return <>{file}<SaveToDocs key={a.id} anexo={a} /></>;
  }
  if (m.preview) return <img src={m.preview} alt="Documento enviado" />;
  if (m.fileLabel) return <span className="attached">{m.fileLabel}</span>;
  return m.hasAttachment ? <span className="attached">Documento enviado</span> : null;
}

/** Anexo pronto para enviar: miniatura (foto) ou cartão com ícone, nome e tipo (documento), com um X no canto. */
function Attachment({ file, onRemove }) {
  const [type, ...rest] = String(file.label ?? "").split(" · ");
  const name = rest.join(" · ") || type;
  return (
    <div className="attachments">
      <div className={"att-chip" + (file.preview ? " att-photo" : "")} title={file.preview ? "Foto do documento" : name}>
        {file.preview ? <img src={file.preview} alt="Foto anexada" /> : (
          <>
            <span className="att-icon" aria-hidden="true"><Icon d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M9 13h6M9 17h4" size={20} /></span>
            <span className="att-text"><b>{name}</b><small>{type}</small></span>
          </>
        )}
        <button type="button" className="att-x" aria-label={`Remover ${file.preview ? "a foto" : name}`} onClick={onRemove}><Icon d="M18 6 6 18M6 6l12 12" size={12} /></button>
      </div>
    </div>
  );
}

/** Limite do plano (402): diz qual limite e quando renova, e oferece o Pro (Grátis) ou o pacote de perguntas. */
function LimitNotice({ m, onPro, onPack }) {
  const l = m.limite ?? {};
  const renova = l.renovaEm ? new Date(l.renovaEm).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }) : "";
  return (
    <div className="limit" role="alert">
      <p>{m.text}</p>
      <div className="limit-actions">
        {l.plano === "pro" ? <button type="button" className="btn" onClick={onPro}>Conhecer o Pro</button> : null}
        {l.pacote ? <button type="button" className={"btn" + (l.plano === "pro" ? " ghost" : "")} onClick={onPack}>Pacote de 200 perguntas</button> : null}
        {renova ? <span className="limit-when">Renova {renova.replace(/\.$/, "")}</span> : null}
      </div>
    </div>
  );
}

export default function ChatApp() {
  const [me, setMe] = useState(null);
  const [view, setView] = useState("chat");
  const [convs, setConvs] = useState([]);
  const [current, setCurrent] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingConv, setLoadingConv] = useState(false);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState(null); // anexo pronto: { anexo, preview?, label }
  const [refs, setRefs] = useState([]); // documentos citados com @ (no máximo 3): { id, titulo, nome, mime, categoria }
  const [mention, setMention] = useState(null); // "@token" sob o cursor: { start, query } ou null
  const [mentionActive, setMentionActive] = useState(0);
  const dismissed = useRef(-1); // posição do "@" que a pessoa fechou com Esc: não reabre até mudar de token
  const ta = useRef(null);
  const [privacy, setPrivacy] = useState(null); // aviso a aceitar (LGPD), ou null
  const [busy, setBusy] = useState(null); // { gen, label }
  const [notice, setNotice] = useState("");
  const [quota, setQuota] = useState(null); // GET /api/uso: para o aviso suave perto do limite
  const [drawer, setDrawer] = useState(false);
  const scroller = useRef(null);
  const file = useRef(null);
  const tempId = useRef(0);
  const gen = useRef(0); // muda a cada troca de conversa: resposta atrasada não cai na conversa errada

  const refreshQuota = useCallback(() => getUso().then(setQuota).catch(() => {}), []);
  const refreshList = useCallback(() => listConversations().then(setConvs).catch((e) => setNotice(e.message)), []);
  // Pessoa logada, conversas do banco e tela inicial (?tela=painel abre direto um painel).
  useEffect(() => {
    // Aviso de privacidade: no primeiro uso e quando o texto muda de versão.
    Promise.all([getMe(), getPrivacy()]).then(([r, notice]) => {
      // Conta nova sem MEI: passa primeiro pelas boas-vindas (CNPJ).
      if (r.needsOnboarding) { window.location.replace("/boas-vindas" + window.location.search); return; }
      setMe(r.user);
      if (r.user?.privacyVersion !== notice.versao) setPrivacy(notice);
      // Com a sessão confirmada, aquece Painel, Finanças e Conta em segundo plano.
      prefetchPanels();
    }).catch(() => {});
    refreshList(); refreshQuota();
    const tela = new URLSearchParams(window.location.search).get("tela");
    if (VIEWS[tela]) setView(tela);
  }, [refreshList, refreshQuota]);

  const busyHere = busy && busy.gen === gen.current ? busy.label : "";
  useEffect(() => {
    const el = scroller.current;
    if (!el || view !== "chat") return;
    const last = el.querySelector("[data-message]:last-of-type");
    // Resposta nova: mostra o começo dela. Pergunta ou carregamento: vai ao fim.
    el.scrollTo({ top: last && !busyHere ? last.offsetTop - 16 : el.scrollHeight, behavior: "smooth" });
  }, [messages.length, busyHere, view, current]);

  const switchTo = (id) => { gen.current += 1; setCurrent(id); setMessages([]); setView("chat"); setDrawer(false); };
  const newChat = () => { switchTo(null); setText(""); setPhoto(null); setRefs([]); setMention(null); };
  const openConv = (id) => {
    if (id === current && view === "chat") { setDrawer(false); return; }
    switchTo(id);
    const mine = gen.current;
    setLoadingConv(true);
    getConversation(id)
      .then((c) => { if (mine === gen.current) setMessages(c.messages.map(fromServer)); })
      .catch((e) => setNotice(e.message))
      .finally(() => { if (mine === gen.current) setLoadingConv(false); });
  };
  // Apagar conversa: modal próprio (ConfirmDelete), nunca o confirm nativo do navegador.
  const [delConv, setDelConv] = useState(null);
  const removeConv = (id) => setDelConv(convs.find((c) => c.id === id) ?? { id, title: "" });

  const send = async (raw, anexo, fresh = false, docs = []) => {
    const mensagem = raw.trim() || (anexo || docs.length ? "Analise este documento." : "");
    if (!mensagem || busy) return;
    if (fresh) switchTo(null);
    const mine = gen.current;
    const convId = fresh ? null : current;
    const tmp = "tmp" + (++tempId.current);
    setMessages((all) => [...all, { id: tmp, role: "user", text: mensagem, preview: anexo?.preview, fileLabel: anexo && !anexo.preview ? anexo.label : undefined, documentos: docs }]);
    setView("chat"); setText(""); setPhoto(null); setRefs([]); setMention(null); setDrawer(false);
    setBusy({ gen: mine, label: anexo || docs.length || mensagem.length > 200 || /nota/i.test(mensagem) ? "Lendo e conferindo o documento…" : "Consultando e conferindo…" });
    try {
      // O servidor grava a pergunta e a resposta e monta o histórico a partir do banco.
      const res = await sendMessage({ mensagem, ...(convId ? { conversationId: convId } : {}), ...(anexo ? { anexo: anexo.anexo } : {}), ...(docs.length ? { documentos: docs.map((d) => d.id) } : {}) });
      if (mine === gen.current) {
        setCurrent(res.conversationId);
        setMessages((all) => [...all.map((m) => (m.id === tmp ? { ...m, id: res.userMessageId, anexo: res.anexo, documentos: res.documentos ?? m.documentos } : m)), { id: res.messageId, role: "ai", data: res, decided: {} }]);
      }
      refreshList(); refreshQuota();
    } catch (e) {
      if (e.code === "PRIVACY_REQUIRED") getPrivacy().then(setPrivacy).catch(() => {});
      // Limite do plano (402): aviso com a renovação e o caminho para o Pro ou o pacote, sem "tentar de novo".
      const limite = e.code === "PLAN_LIMIT" ? e.info : null;
      if (limite) refreshQuota();
      if (mine === gen.current) setMessages((all) => [...all, limite ? { id: "lim" + tmp, role: "limit", text: e.message, limite } : { id: "err" + tmp, role: "error", text: e.message, retryText: raw, retryDocs: docs, tmp }]);
    } finally {
      setBusy(null);
    }
  };
  const retry = (m) => { setMessages((all) => all.filter((x) => x.id !== m.id && x.id !== m.tmp)); send(m.retryText, null, false, m.retryDocs ?? []); };
  const decide = (msgId) => (runId, state) => {
    setMessages((all) => all.map((m) => (m.id === msgId ? { ...m, decided: { ...m.decided, [runId]: state } } : m)));
    if (current) saveDecision(current, msgId, runId, state).catch((e) => setNotice(e.message));
  };

  const go = (v) => { setView(v); setDrawer(false); };
  // Do aviso de limite para Conta › Plano, já no checkout do Pro ou do pacote.
  const goPlan = (param) => { window.history.replaceState(null, "", `${window.location.pathname}?${param}`); go("conta"); };
  const ask = (q) => send(q, null, true);
  const pickPhoto = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { setPhoto(await readAttachment(f)); } catch (err) { setNotice(err.message); }
  };
  // Colar (Ctrl/Cmd+V) imagem ou arquivo direto no campo: vira anexo, como pelo botão +.
  const onPaste = async (e) => {
    const f = [...(e.clipboardData?.files ?? [])][0];
    if (!f) return;
    e.preventDefault();
    try { setPhoto(await readAttachment(f.name ? f : new File([f], `imagem-colada.${(f.type.split("/")[1] || "png")}`, { type: f.type }))); }
    catch (err) { setNotice(err.message); }
  };
  const submit = (e) => { e.preventDefault(); send(text, photo, false, refs); };

  // ── Menu "@": documentos da pessoa ──
  const cheio = refs.length >= MAX_MENCOES;
  const busca = useDocumentosBusca(!!mention, mention?.query ?? "", refs.map((d) => d.id));
  const menuItems = cheio ? [] : busca.items;
  const syncMention = (value, caret) => {
    const t = tokenArroba(value, caret);
    if (t && t.start === dismissed.current) { setMention(null); return; }
    if (!t) dismissed.current = -1;
    setMention((old) => { if (t && (!old || old.start !== t.start || old.query !== t.query)) setMentionActive(0); return t; });
  };
  const closeMention = () => { if (mention) dismissed.current = mention.start; setMention(null); };
  const pickDoc = (d) => {
    if (!mention || refs.length >= MAX_MENCOES) return;
    const el = ta.current;
    const caret = el?.selectionStart ?? text.length;
    const inserido = `@${tituloCurto(d)} `;
    const novo = text.slice(0, mention.start) + inserido + text.slice(caret);
    setText(novo.slice(0, 4000));
    setRefs((all) => (all.some((x) => x.id === d.id) ? all : [...all, { id: d.id, titulo: d.titulo || d.nome, nome: d.nome, mime: d.mime, categoria: d.categoria }]));
    setMention(null); dismissed.current = -1;
    const pos = mention.start + inserido.length;
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(pos, pos); });
  };
  // Botão @: põe um "@" no cursor (com espaço antes, se preciso) e abre o menu.
  const openMention = () => {
    const el = ta.current;
    if (!el) return;
    const at = el.selectionStart ?? text.length;
    const sep = at > 0 && !/\s/.test(text[at - 1]) ? " " : "";
    const novo = text.slice(0, at) + sep + "@" + text.slice(el.selectionEnd ?? at);
    const pos = at + sep.length + 1;
    dismissed.current = -1;
    setText(novo.slice(0, 4000));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(pos, pos); syncMention(novo, pos); });
  };
  const onKeyDown = (e) => {
    if (mention && !e.nativeEvent.isComposing) {
      if (e.key === "Escape") { e.preventDefault(); closeMention(); return; }
      if (menuItems.length) {
        if (e.key === "ArrowDown") { e.preventDefault(); setMentionActive((i) => (i + 1) % menuItems.length); return; }
        if (e.key === "ArrowUp") { e.preventDefault(); setMentionActive((i) => (i - 1 + menuItems.length) % menuItems.length); return; }
        if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pickDoc(menuItems[Math.min(mentionActive, menuItems.length - 1)]); return; }
      }
    }
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };
  const conv = convs.find((c) => c.id === current);
  const title = view === "chat" ? (conv?.title ?? "emprio") : VIEWS[view][0];
  const isHome = !messages.length && !busyHere && !loadingConv;
  const firstName = me?.nome?.split(" ")[0];

  // Aviso suave perto do limite: cota do mês ou janela da semana acima de 80%.
  const aviso = (() => {
    const q = quota?.perguntas;
    if (!q) return "";
    if ((q.mes.percentual ?? 0) >= 80) return `Você usou ${q.mes.usadas} de ${q.mes.limite} perguntas deste mês.`;
    if ((q.semana.percentual ?? 0) >= 80) return `Você usou ${q.semana.usadas} de ${q.semana.limite} perguntas desta semana.`;
    return "";
  })();
  const quotaLine = aviso ? <p className="quota" role="status">{aviso} <button type="button" onClick={() => go("conta")}>Ver plano</button></p> : null;

  const composer = (
    <form onSubmit={submit} className="composer" data-size={isHome ? "lg" : undefined}>
      {mention ? <MentionMenu items={menuItems} loading={busca.loading} done={busca.done} active={Math.min(mentionActive, Math.max(0, menuItems.length - 1))} full={cheio} onPick={pickDoc} onHover={setMentionActive} /> : null}
      {photo ? <Attachment file={photo} onRemove={() => setPhoto(null)} /> : null}
      <RefChips docs={refs} onRemove={(id) => setRefs((all) => all.filter((d) => d.id !== id))} />
      <label htmlFor="composer" className="sr-only">Mensagem</label>
      <textarea id="composer" ref={ta} rows={isHome ? 2 : 1} value={text} maxLength={4000} autoFocus={isHome}
        placeholder={isHome ? "Como posso ajudar no seu MEI hoje? Digite @ para citar um documento." : "Responder…"}
        onChange={(e) => { setText(e.target.value); syncMention(e.target.value, e.target.selectionStart); }}
        onClick={(e) => syncMention(e.target.value, e.target.selectionStart)}
        onKeyUp={(e) => { if (/^(Arrow(Left|Right)|Home|End)$/.test(e.key)) syncMention(e.target.value, e.target.selectionStart); }}
        onBlur={() => setMention(null)} onPaste={onPaste} onKeyDown={onKeyDown}
        aria-haspopup="listbox" aria-controls={mention && menuItems.length ? "mention-list" : undefined}
        aria-activedescendant={mention && menuItems.length ? `mention-opt-${Math.min(mentionActive, menuItems.length - 1)}` : undefined} />
      <div className="tools">
        <button type="button" className="icon" aria-label="Anexar documento: foto, PDF ou XML da nota" title="Anexar foto, PDF ou XML da nota" onClick={() => file.current.click()}><Icon d={PLUS} size={20} /></button>
        <button type="button" className="icon at" aria-label="Mencionar documento" title="Mencionar documento (@)" onClick={openMention}><Icon d={AT} size={18} /></button>
        <input ref={file} type="file" accept={ACCEPT_FILES} hidden onChange={pickPhoto} />
        <span className="hint">{me ? `${me.nome} · MEI` : ""}</span>
        <button type="submit" className="send" aria-label="Enviar" disabled={!!busy || (!text.trim() && !photo && !refs.length)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg></button>
      </div>
    </form>
  );

  return (
    <div className="chat e-app">
      <ConfirmDelete open={!!delConv} onClose={() => setDelConv(null)} title="Apagar esta conversa?"
        message={delConv?.title ? `"${delConv.title}" sai do seu histórico. Isso não pode ser desfeito.` : "A conversa sai do seu histórico. Isso não pode ser desfeito."}
        onConfirm={() => deleteConversation(delConv.id)}
        onDone={() => { if (current === delConv?.id) newChat(); refreshList(); }} />
      {privacy ? <Privacy notice={privacy} onAccepted={(versao) => { setPrivacy(null); setMe((m) => (m ? { ...m, privacyVersion: versao } : m)); }} /> : null}
      {drawer ? <button type="button" className="backdrop" aria-label="Fechar menu" onClick={() => setDrawer(false)} /> : null}
      <aside data-open={drawer}>
        <a href="/" className="brand" aria-label="Emprio Dashboard, ir para o site"><Logo size={26} /><span>emprio <em>Dashboard</em></span></a>
        <button type="button" className="new" onClick={newChat}><Icon d={PLUS} />Nova conversa</button>
        <nav aria-label="Seções" className="sections">
          {Object.entries(VIEWS).map(([k, [label, d]]) => (
            <button key={k} type="button" aria-current={view === k ? "page" : undefined} onClick={() => go(k)}><Icon d={d} />{label}</button>
          ))}
        </nav>
        <nav aria-label="Conversas" className="convs">
          <h2>Conversas</h2>
          {convs.map((c) => (
            <div key={c.id} className="conv" data-current={view === "chat" && c.id === current}>
              <button type="button" aria-current={view === "chat" && c.id === current ? "page" : undefined} onClick={() => openConv(c.id)}>{c.title}</button>
              <button type="button" className="del" aria-label={`Apagar a conversa ${c.title}`} onClick={() => removeConv(c.id)}><Icon d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" size={15} /></button>
            </div>
          ))}
          {convs.length ? null : <p className="none">Suas conversas aparecem aqui.</p>}
        </nav>
        <button type="button" className="who" onClick={() => go("conta")} aria-label="Abrir sua conta">
          <span className="avatar" aria-hidden="true">{initials(me?.nome)}</span>
          <span className="who-text"><b>{me?.nome ?? " "}</b><span>{me?.email ?? " "}</span></span>
        </button>
        {/* Uso da IA, no estilo do Claude: plano e duas barras finas (mês e semana). Clica e abre a Conta. */}
        {quota?.perguntas ? (
          <button type="button" className="usage" onClick={() => go("conta")} aria-label="Ver uso e plano">
            <span className="usage-head"><b>{quota.plano === "gratis" ? "Plano Grátis" : quota.plano === "pro_anual" ? "Pro anual" : "Pro"}</b><span>Uso da IA</span></span>
            {[["Este mês", quota.perguntas.mes], ["Esta semana", quota.perguntas.semana]].map(([rotulo, u]) => (
              <span className="usage-row" key={rotulo}>
                <span className="usage-label"><span>{rotulo}</span><span className="e-num">{u.usadas} de {u.limite}</span></span>
                <span className="usage-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, u.percentual ?? 0)}%` }} data-tone={(u.percentual ?? 0) >= 90 ? "bad" : (u.percentual ?? 0) >= 80 ? "warn" : undefined} /></span>
              </span>
            ))}
          </button>
        ) : null}
      </aside>

      <main>
        <header>
          <button type="button" aria-label="Abrir menu" onClick={() => setDrawer(true)}><Icon d="M4 7h16M4 12h16M4 17h10" size={22} /></button>
          <b>{title === "emprio" ? <>emprio <em className="brand-em">Dashboard</em></> : title}</b>
          <button type="button" aria-label="Nova conversa" onClick={newChat}><Icon d={PLUS} size={22} /></button>
        </header>
        {notice ? <p className="offline" role="alert">{notice} <button type="button" onClick={() => setNotice("")}>Fechar</button></p> : null}

        {view === "painel" ? <Painel onAsk={ask} go={go} /> : null}
        {view === "financas" ? <Financas onAsk={ask} go={go} /> : null}
        {view === "documentos" ? <Documentos onOpenConversation={openConv} /> : null}
        {view === "conta" ? <Conta me={me} onConversationsCleared={() => { newChat(); refreshList(); }} /> : null}

        {view === "chat" && isHome ? (
          <div className="home">
            <div className="home-inner">
              <h1>{greeting()}{firstName ? `, ${firstName}` : ""}</h1>
              {composer}
              {quotaLine}
              <div className="chips">
                {SUGGESTIONS.map(([t, sub]) => <button key={t} type="button" disabled={!!busy} onClick={() => send(t)}><span className="chip-text"><span>{t}</span><small>{sub}</small></span><Icon d="M5 12h14M13 6l6 6-6 6" size={16} /></button>)}
              </div>
            </div>
          </div>
        ) : null}

        {view === "chat" && !isHome ? (
          <>
            <div className="scroll" ref={scroller}>
              <div className="column">
                {loadingConv ? <p className="thinking" role="status">Abrindo a conversa<i /><i /><i /></p> : null}
                {messages.map((m) => (
                  <div key={m.id} data-message={m.role === "ai" ? "" : undefined} className={`row ${m.role}`}>
                    {m.role === "user" ? (
                      <div className="user-msg"><MessageFile m={m} /><MessageDocs docs={m.documentos} />{m.text ? <div className="bubble">{m.text}</div> : null}</div>
                    ) : m.role === "ai" ? (
                      <Answer data={m.data} decided={m.decided} onDecided={decide(m.id)} onConfirmed={invalidatePanels} />
                    ) : m.role === "limit" ? (
                      <LimitNotice m={m} onPro={() => goPlan("plano=pro")} onPack={() => goPlan("pacote=1")} />
                    ) : (
                      <div className="failure" role="alert"><span>{m.text}</span>{m.retryText ? <button type="button" className="btn" onClick={() => retry(m)} disabled={!!busy}>Tentar de novo</button> : null}</div>
                    )}
                  </div>
                ))}
                {busyHere ? <p className="thinking" role="status">{busyHere}<i /><i /><i /></p> : null}
              </div>
            </div>
            <div className="dock">
              {composer}
              {quotaLine}
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
