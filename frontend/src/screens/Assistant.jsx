"use client";
// Gerado a partir do design (Main.dc.html); a partir daqui é código do app, edite à vontade.
import React from "react";
import { DCLogic } from "../lib/dc-logic";

function view(v) {
  return (
    <>
<div style={{ "position": "relative", "display": "flex", "width": "100%", "height": "100dvh", "minHeight": "620px", "overflow": "hidden", "background": "#FFFFFF", "color": "#161616", "fontFamily": "'Geist',-apple-system,BlinkMacSystemFont,system-ui,sans-serif", "fontSize": "15px", "zoom": v.zoom }}>{v.showBackdrop ? (<><button onClick={v.closeDrawer} aria-label="Fechar menu" style={{ "position": "absolute", "inset": "0", "zIndex": "25", "border": "0", "padding": "0", "background": "rgba(22,22,22,.32)", "cursor": "pointer" }} />
</>) : null}
<aside style={{ "position": v.sb.pos, "left": "0", "top": "0", "bottom": "0", "zIndex": "30", "width": "272px", "flex": "none", "transform": v.sb.tf, "transition": "transform .25s ease", "boxShadow": v.sb.sh, "background": "#F7F6F3", "borderRight": "1px solid #ECEAE5", "display": "flex", "flexDirection": "column" }}><div style={{ "display": "flex", "alignItems": "center", "gap": "10px", "height": "60px", "padding": "0 16px", "flex": "none" }}><svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#E4572E" />
<path d="M4.9 21.4C5.8 17.5 7.3 14.6 9.3 14.6C11.2 14.6 12.6 16.4 13.4 17.9L9.4 21.4Z" fill="#FFFFFF" />
<path d="M10.6 21.4C12 20.2 13.6 17.9 16.3 17.4C17.2 17.2 17.6 16.8 17.9 15.8C18.7 12.4 19.6 9.2 21.7 9.2C24.2 9.2 26.1 14.2 27 21.4Z" fill="#FFFFFF" />
<path d="M3.6 22.7H28.4" stroke="#FFFFFF" strokeWidth=".8" strokeLinecap="round" />
<path d="M9.9 14.5L20.6 9.5" stroke="#FFFFFF" strokeWidth=".45" strokeLinecap="round" />
<path d="M15.2 12.1V13.2" stroke="#FFFFFF" strokeWidth=".45" />
<rect x="14.05" y="13.25" width="2.3" height="1.85" rx=".55" fill="none" stroke="#FFFFFF" strokeWidth=".5" />
</svg>
<span style={{ "fontSize": "19px", "fontWeight": "600", "letterSpacing": "-0.035em" }}>{"emprio"}</span>
</div>
<div style={{ "padding": "4px 12px 12px", "flex": "none" }}><button onClick={v.newChat} style={{ "width": "100%", "display": "flex", "alignItems": "center", "gap": "10px", "height": "44px", "padding": "0 14px", "background": "#FFFFFF", "border": "1px solid #E3E1DC", "borderRadius": "12px", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" />
<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
</svg>
{"Nova conversa"}</button>
</div>
<nav aria-label="Seções" style={{ "padding": "0 12px", "display": "flex", "flexDirection": "column", "gap": "2px", "flex": "none" }}>{(v.nav || []).map((n, n_i) => (<React.Fragment key={n_i}><button onClick={n.go} aria-current={n.cur} style={{ "display": "flex", "alignItems": "center", "gap": "12px", "height": "38px", "padding": "0 12px", "border": "0", "borderRadius": "10px", "background": n.bg, "fontFamily": "inherit", "fontSize": "15px", "fontWeight": n.fw, "color": "#161616", "cursor": "pointer", "textAlign": "left" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={n.icon} />
</svg>
<span style={{ "flex": "1" }}>{n.label}</span>
{n.hasCount ? (<><span style={{ "minWidth": "20px", "height": "20px", "padding": "0 6px", "boxSizing": "border-box", "borderRadius": "10px", "background": "#E4572E", "color": "#FFFFFF", "fontSize": "12px", "fontWeight": "600", "display": "flex", "alignItems": "center", "justifyContent": "center" }}>{n.count}</span>
</>) : null}
</button>
</React.Fragment>))}
</nav>
<div style={{ "flex": "1", "minHeight": "0", "overflowY": "auto", "padding": "20px 12px 12px", "display": "flex", "flexDirection": "column", "gap": "2px" }}><div style={{ "display": "flex", "alignItems": "center", "justifyContent": "space-between", "padding": "0 4px 6px 12px" }}><span style={{ "fontSize": "12px", "fontWeight": "500", "color": "#6B6963" }}>{"Conversas"}</span>
<button onClick={v.goConvs} style={{ "height": "28px", "padding": "0 8px", "border": "0", "background": "none", "borderRadius": "8px", "fontFamily": "inherit", "fontSize": "12px", "fontWeight": "500", "color": "#4A4843", "cursor": "pointer", "textDecoration": "underline", "textUnderlineOffset": "3px" }}>{"Ver todas"}</button>
</div>
{(v.history || []).map((h, h_i) => (<React.Fragment key={h_i}><button onClick={h.open} aria-current={h.cur} style={{ "display": "flex", "alignItems": "center", "height": "38px", "padding": "0 12px", "border": "0", "borderRadius": "10px", "background": h.bg, "fontFamily": "inherit", "fontSize": "14px", "color": "#161616", "cursor": "pointer", "textAlign": "left" }}><span style={{ "flex": "1", "minWidth": "0", "whiteSpace": "nowrap", "overflow": "hidden", "textOverflow": "ellipsis" }}>{h.title}</span>
</button>
</React.Fragment>))}
</div>
<div style={{ "flex": "none", "borderTop": "1px solid #ECEAE5", "padding": "10px 12px", "display": "flex", "alignItems": "center", "gap": "4px" }}><button onClick={v.goPerfil} style={{ "flex": "1", "minWidth": "0", "display": "flex", "alignItems": "center", "gap": "10px", "minHeight": "48px", "padding": "4px 8px", "border": "0", "borderRadius": "10px", "background": v.perfilBg, "fontFamily": "inherit", "cursor": "pointer", "textAlign": "left" }}><span style={{ "width": "34px", "height": "34px", "borderRadius": "50%", "background": "#161616", "color": "#FFFFFF", "display": "flex", "alignItems": "center", "justifyContent": "center", "fontSize": "13px", "fontWeight": "600", "flex": "none" }}>{"JA"}</span>
<span style={{ "display": "flex", "flexDirection": "column", "minWidth": "0" }}><span style={{ "fontSize": "14px", "fontWeight": "500", "color": "#161616" }}>{"Juliana Alves"}</span>
<span style={{ "fontSize": "12px", "color": "#6B6963" }}>{"Cabeleireira · MEI"}</span>
</span>
</button>
<button onClick={v.goConfig} aria-label="Configurações" style={{ "width": "44px", "height": "44px", "flex": "none", "border": "0", "borderRadius": "10px", "background": v.configBg, "color": "#161616", "display": "flex", "alignItems": "center", "justifyContent": "center", "cursor": "pointer" }}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.6a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.6a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2" />
<circle cx="12" cy="12" r="3" />
</svg>
</button>
</div>
</aside>
<div style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "height": "100%" }}>{v.isMobile ? (<><header style={{ "flex": "none", "height": "56px", "display": "flex", "alignItems": "center", "gap": "4px", "padding": "0 6px", "borderBottom": "1px solid #ECEAE5", "background": "#FFFFFF" }}><button onClick={v.openDrawer} aria-label="Abrir menu" style={{ "width": "44px", "height": "44px", "border": "0", "background": "none", "borderRadius": "10px", "color": "#161616", "display": "flex", "alignItems": "center", "justifyContent": "center", "cursor": "pointer" }}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16" />
<path d="M4 12h16" />
<path d="M4 17h10" />
</svg>
</button>
<span style={{ "flex": "1", "minWidth": "0", "textAlign": "center", "fontSize": "16px", "fontWeight": "600", "whiteSpace": "nowrap", "overflow": "hidden", "textOverflow": "ellipsis" }}>{v.topTitle}</span>
<button onClick={v.newChat} aria-label="Nova conversa" style={{ "width": "44px", "height": "44px", "border": "0", "background": "none", "borderRadius": "10px", "color": "#161616", "display": "flex", "alignItems": "center", "justifyContent": "center", "cursor": "pointer" }}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" />
<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
</svg>
</button>
</header>
</>) : null}
{v.isChat ? (<><div style={{ "flex": "1", "minHeight": "0", "display": "flex", "flexDirection": "column" }}><div id="chatScroll" style={{ "flex": "1", "minHeight": "0", "overflowY": "auto" }}><div style={{ "maxWidth": "720px", "margin": "0 auto", "padding": `${v.padTop} 20px 24px`, "boxSizing": "border-box", "minHeight": "100%", "display": "flex", "flexDirection": "column", "gap": "28px" }}>{v.isEmpty ? (<><div style={{ "flex": "1", "display": "flex", "flexDirection": "column", "justifyContent": "center", "gap": "28px", "padding": "24px 0" }}><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "30px", "fontWeight": "600", "letterSpacing": "-0.03em", "lineHeight": "1.15" }}>{"Olá, Juliana."}<br />
{"Como posso ajudar hoje?"}</h1>
</div>
{v.showDasBanner ? (<><div style={{ "display": "flex", "alignItems": "center", "gap": "14px", "padding": "14px 16px", "border": "1px solid #F4D3C6", "background": "#FDF3EE", "borderRadius": "16px" }}><span style={{ "width": "8px", "height": "8px", "borderRadius": "50%", "background": "#E4572E", "flex": "none" }} />
<span style={{ "flex": "1", "fontSize": "15px", "lineHeight": "1.4" }}>{"Seu DAS de novembro vence dia 20. São R$ 80,90."}</span>
<button onClick={v.askDas} style={{ "flex": "none", "height": "36px", "padding": "0 14px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "cursor": "pointer" }}>{"Pagar"}</button>
</div>
</>) : null}
<div style={{ "display": "grid", "gridTemplateColumns": `repeat(${v.sugCols},minmax(0,1fr))`, "gap": "10px" }}>{(v.suggestions || []).map((s, s_i) => (<React.Fragment key={s_i}><button onClick={s.run} style={{ "display": "flex", "flexDirection": "column", "alignItems": "flex-start", "gap": "3px", "textAlign": "left", "padding": "14px 16px", "minHeight": "44px", "border": "1px solid #ECEAE5", "borderRadius": "16px", "background": "#FFFFFF", "fontFamily": "inherit", "cursor": "pointer" }}><span style={{ "fontSize": "15px", "fontWeight": "500", "color": "#161616" }}>{s.title}</span>
<span style={{ "fontSize": "13px", "color": "#6B6963" }}>{s.sub}</span>
</button>
</React.Fragment>))}
</div>
</div>
</>) : null}
{(v.msgs || []).map((m, m_i) => (<React.Fragment key={m_i}><div style={{ "display": "flex", "flexDirection": "column" }}>{m.isUser ? (<><div style={{ "alignSelf": "flex-end", "maxWidth": "82%", "display": "flex", "flexDirection": "column", "alignItems": "flex-end", "gap": "6px" }}>{m.hasAttach ? (<><span style={{ "display": "flex", "alignItems": "center", "gap": "8px", "height": "40px", "padding": "0 14px", "border": "1px solid #ECEAE5", "borderRadius": "12px", "fontSize": "14px", "color": "#161616" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" />
<circle cx="9" cy="9" r="2" />
<path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
</svg>
{m.attach}</span>
</>) : null}
<div style={{ "background": "#F1F0EC", "borderRadius": "20px", "padding": "10px 16px", "fontSize": "15px", "lineHeight": "1.45" }}>{m.text}</div>
</div>
</>) : null}
{m.isAi ? (<><div style={{ "display": "flex", "gap": "14px", "alignItems": "flex-start" }}><div style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "14px", "paddingTop": "2px" }}><div style={{ "fontSize": "15.5px", "lineHeight": "1.6", "whiteSpace": "pre-line" }}>{m.text}</div>
{m.hasBar ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px", "maxWidth": "420px" }}><div style={{ "height": "8px", "borderRadius": "4px", "background": "#ECEAE5", "overflow": "hidden" }}><div style={{ "height": "100%", "width": m.barW, "background": "#161616", "borderRadius": "4px" }} />
</div>
<div style={{ "display": "flex", "justifyContent": "space-between", "fontSize": "13px", "color": "#6B6963" }}><span>{m.barL}</span>
<span>{m.barR}</span>
</div>
</div>
</>) : null}
{m.hasConfirm ? (<><div style={{ "border": "1px solid #E3E1DC", "borderRadius": "16px", "overflow": "hidden", "maxWidth": "460px" }}><div style={{ "padding": "14px 16px 4px", "fontSize": "15px", "fontWeight": "600" }}>{m.cTitle}</div>
<div style={{ "padding": "4px 16px 12px", "display": "flex", "flexDirection": "column" }}>{(m.cLines || []).map((l, l_i) => (<React.Fragment key={l_i}><div style={{ "display": "flex", "justifyContent": "space-between", "gap": "16px", "padding": "7px 0", "fontSize": "14px" }}><span style={{ "color": "#6B6963" }}>{l.k}</span>
<span style={{ "textAlign": "right" }}>{l.v}</span>
</div>
</React.Fragment>))}
</div>
{m.cOpen ? (<><div style={{ "display": "flex", "gap": "8px", "padding": "12px 16px", "borderTop": "1px solid #ECEAE5", "background": "#FAFAF8" }}><button onClick={m.no} style={{ "height": "40px", "padding": "0 16px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Agora não"}</button>
<button onClick={m.ok} style={{ "flex": "1", "height": "40px", "padding": "0 16px", "border": "0", "borderRadius": "999px", "background": "#161616", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#FFFFFF", "cursor": "pointer" }}>{m.cOk}</button>
</div>
</>) : null}
{m.cClosed ? (<><div style={{ "display": "flex", "alignItems": "center", "gap": "8px", "padding": "12px 16px", "borderTop": "1px solid #ECEAE5", "fontSize": "14px", "color": m.cStatusFg }}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={m.cStatusIcon} />
</svg>
{m.cStatus}</div>
</>) : null}
</div>
</>) : null}
{m.hasDoc ? (<><div style={{ "display": "flex", "alignItems": "center", "gap": "12px", "padding": "10px 10px 10px 14px", "border": "1px solid #E3E1DC", "borderRadius": "14px", "maxWidth": "460px" }}><span style={{ "width": "36px", "height": "36px", "borderRadius": "10px", "background": "#F1F0EC", "display": "flex", "alignItems": "center", "justifyContent": "center", "flex": "none" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#161616" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
<path d="M14 2v4a2 2 0 0 0 2 2h4" />
</svg>
</span>
<span style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column" }}><span style={{ "fontSize": "14px", "fontWeight": "500" }}>{m.docName}</span>
<span style={{ "fontSize": "13px", "color": "#6B6963" }}>{m.docSub}</span>
</span>
<button onClick={m.share} style={{ "height": "36px", "padding": "0 14px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "13px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Enviar no WhatsApp"}</button>
</div>
</>) : null}
{m.hasPix ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "10px", "maxWidth": "460px" }}><div style={{ "padding": "12px 14px", "border": "1px dashed #CFCBC2", "borderRadius": "12px", "fontSize": "13px", "color": "#4A4843", "wordBreak": "break-all", "lineHeight": "1.5" }}>{"00020126580014BR.GOV.BCB.PIX0136a1f4e9c2-7b31-4d2e-9e0a-55c81f2d0b6e5204000053039865406080.905802BR"}</div>
<button onClick={m.copyPix} style={{ "alignSelf": "flex-start", "height": "40px", "padding": "0 18px", "border": "0", "borderRadius": "999px", "background": "#161616", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#FFFFFF", "cursor": "pointer" }}>{"Copiar código Pix"}</button>
</div>
</>) : null}
{m.hasError ? (<><div style={{ "display": "flex", "alignItems": "center", "gap": "12px", "padding": "12px 14px", "border": "1px solid #F3C9C4", "background": "#FDF2F1", "borderRadius": "14px", "maxWidth": "460px" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#B42318" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ "flex": "none" }}><circle cx="12" cy="12" r="10" />
<path d="M12 8v4" />
<path d="M12 16h.01" />
</svg>
<span style={{ "flex": "1", "fontSize": "14px", "color": "#7A1A12", "lineHeight": "1.4" }}>{m.errText}</span>
{m.canRetry ? (<><button onClick={m.retry} style={{ "flex": "none", "height": "36px", "padding": "0 14px", "border": "0", "borderRadius": "999px", "background": "#161616", "fontFamily": "inherit", "fontSize": "13px", "fontWeight": "500", "color": "#FFFFFF", "cursor": "pointer" }}>{"Tentar de novo"}</button>
</>) : null}
</div>
</>) : null}
{m.hasHandoff ? (<><div style={{ "border": "1px solid #E3E1DC", "borderRadius": "16px", "overflow": "hidden", "maxWidth": "460px" }}><div style={{ "display": "flex", "alignItems": "center", "gap": "8px", "padding": "9px 16px", "background": "#F7F6F3", "borderBottom": "1px solid #ECEAE5", "fontSize": "12.5px", "color": "#6B6963" }}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" />
<path d="M7 11V7a5 5 0 0 1 10 0v4" />
</svg>
{"Etapa fora do Emprio · "}{m.hSite}</div>
<div style={{ "padding": "14px 16px 4px", "fontSize": "15px", "fontWeight": "600" }}>{m.cTitle}</div>
<div style={{ "padding": "0 16px 14px", "fontSize": "14px", "lineHeight": "1.5", "color": "#4A4843" }}>{m.hSub}</div>
{m.cOpen ? (<><div style={{ "display": "flex", "gap": "8px", "padding": "12px 16px", "borderTop": "1px solid #ECEAE5", "background": "#FAFAF8" }}><button onClick={m.no} style={{ "height": "40px", "padding": "0 16px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Agora não"}</button>
<button onClick={m.ok} style={{ "flex": "1", "height": "40px", "padding": "0 16px", "border": "0", "borderRadius": "999px", "background": "#161616", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#FFFFFF", "cursor": "pointer" }}>{m.cOk}</button>
</div>
</>) : null}
{m.hClosed ? (<><div style={{ "display": "flex", "alignItems": "center", "gap": "8px", "padding": "12px 16px", "borderTop": "1px solid #ECEAE5", "fontSize": "14px", "color": m.cStatusFg }}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={m.cStatusIcon} />
</svg>
{m.hStatus}</div>
</>) : null}
</div>
</>) : null}
{m.hasList ? (<><div style={{ "border": "1px solid #E3E1DC", "borderRadius": "16px", "overflow": "hidden", "maxWidth": "460px" }}><div style={{ "padding": "14px 16px 8px", "fontSize": "15px", "fontWeight": "600" }}>{m.listTitle}</div>
{(m.listItems || []).map((it, it_i) => (<React.Fragment key={it_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "12px", "padding": "11px 16px", "borderTop": "1px solid #ECEAE5" }}><span style={{ "width": "8px", "height": "8px", "borderRadius": "50%", "background": it.dot, "flex": "none" }} />
<span style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column" }}><span style={{ "fontSize": "14px", "fontWeight": "500" }}>{it.t}</span>
<span style={{ "fontSize": "13px", "color": "#6B6963" }}>{it.s}</span>
</span>
<span style={{ "fontSize": "14px", "fontWeight": "500", "color": it.fg }}>{it.v}</span>
</div>
</React.Fragment>))}
</div>
</>) : null}
{m.hasSteps ? (<><div style={{ "border": "1px solid #E3E1DC", "borderRadius": "16px", "overflow": "hidden", "maxWidth": "460px" }}><div style={{ "padding": "14px 16px 8px", "fontSize": "15px", "fontWeight": "600" }}>{m.cTitle}</div>
{(m.stepItems || []).map((st, st_i) => (<React.Fragment key={st_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "12px", "padding": "11px 16px", "borderTop": "1px solid #ECEAE5" }}><span style={{ "width": "22px", "height": "22px", "boxSizing": "border-box", "borderRadius": "50%", "background": st.bg, "border": `1.5px solid ${st.bd}`, "color": st.fg, "display": "flex", "alignItems": "center", "justifyContent": "center", "fontSize": "12px", "fontWeight": "600", "flex": "none" }}>{st.sym}</span>
<span style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column" }}><span style={{ "fontSize": "14px", "fontWeight": "500" }}>{st.t}</span>
<span style={{ "fontSize": "13px", "color": "#6B6963", "lineHeight": "1.4" }}>{st.s}</span>
</span>
{st.hasTag ? (<><span style={{ "flex": "none", "height": "22px", "padding": "0 8px", "borderRadius": "999px", "background": "#F1F0EC", "fontSize": "12px", "color": "#4A4843", "display": "flex", "alignItems": "center" }}>{st.tag}</span>
</>) : null}
</div>
</React.Fragment>))}
</div>
</>) : null}
{m.hasChips ? (<><div style={{ "display": "flex", "flexWrap": "wrap", "gap": "8px" }}>{(m.chips || []).map((c, c_i) => (<React.Fragment key={c_i}><button onClick={c.run} style={{ "height": "36px", "padding": "0 14px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "color": "#161616", "cursor": "pointer" }}>{c.label}</button>
</React.Fragment>))}
</div>
</>) : null}
{m.hasSource ? (<><span style={{ "fontSize": "13px", "color": "#6B6963" }}>{m.source}</span>
</>) : null}
</div>
</div>
</>) : null}
</div>
</React.Fragment>))}
{v.thinking ? (<><div style={{ "display": "flex", "gap": "14px", "alignItems": "center" }} role="status"><span style={{ "fontSize": "15px", "color": "#6B6963" }}>{v.thinkText}</span>
<span style={{ "display": "flex", "gap": "4px" }} aria-hidden="true"><span style={{ "width": "5px", "height": "5px", "borderRadius": "50%", "background": "#6B6963", "opacity": v.d1 }} />
<span style={{ "width": "5px", "height": "5px", "borderRadius": "50%", "background": "#6B6963", "opacity": v.d2 }} />
<span style={{ "width": "5px", "height": "5px", "borderRadius": "50%", "background": "#6B6963", "opacity": v.d3 }} />
</span>
</div>
</>) : null}
</div>
</div>
<div style={{ "flex": "none", "padding": "8px 16px 14px", "background": "#FFFFFF" }}><div style={{ "maxWidth": "720px", "margin": "0 auto", "display": "flex", "flexDirection": "column", "gap": "8px" }}><div style={{ "display": "flex", "alignItems": "flex-end", "gap": "6px", "padding": "8px", "border": "1px solid #E3E1DC", "borderRadius": "26px", "background": "#FFFFFF", "boxShadow": "0 1px 2px rgba(22,22,22,.04),0 6px 20px rgba(22,22,22,.05)" }}><button onClick={v.attachPhoto} aria-label="Enviar foto de um documento" style={{ "width": "40px", "height": "40px", "flex": "none", "border": "0", "borderRadius": "50%", "background": "none", "color": "#161616", "display": "flex", "alignItems": "center", "justifyContent": "center", "cursor": "pointer" }}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14" />
<path d="M5 12h14" />
</svg>
</button>
<label htmlFor="composer" style={{ "position": "absolute", "width": "1px", "height": "1px", "overflow": "hidden", "clip": "rect(0 0 0 0)" }}>{"Mensagem"}</label>
<input id="composer" value={v.text} onChange={v.onText} onKeyDown={v.onKey} placeholder="Pergunte qualquer coisa sobre seu MEI" style={{ "flex": "1", "minWidth": "0", "height": "40px", "border": "0", "outline": "none", "background": "none", "fontFamily": "inherit", "fontSize": "16px", "color": "#161616" }} />
<button onClick={v.voice} aria-label="Falar em vez de digitar" style={{ "width": "40px", "height": "40px", "flex": "none", "border": "0", "borderRadius": "50%", "background": "none", "color": "#161616", "display": "flex", "alignItems": "center", "justifyContent": "center", "cursor": "pointer" }}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect width="6" height="12" x="9" y="2" rx="3" />
<path d="M19 10v1a7 7 0 0 1-14 0v-1" />
<path d="M12 18v4" />
</svg>
</button>
<button onClick={v.send} aria-label="Enviar" style={{ "width": "40px", "height": "40px", "flex": "none", "border": "0", "borderRadius": "50%", "background": v.sendBg, "color": "#FFFFFF", "display": "flex", "alignItems": "center", "justifyContent": "center", "cursor": "pointer" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5" />
<path d="m5 12 7-7 7 7" />
</svg>
</button>
</div>
<span style={{ "textAlign": "center", "fontSize": "12px", "color": "#6B6963" }}>{"Nada é pago ou enviado sem a sua confirmação."}</span>
</div>
</div>
</div>
</>) : null}
{v.isPage ? (<><div style={{ "flex": "1", "minHeight": "0", "overflowY": "auto" }}><div style={{ "maxWidth": "720px", "margin": "0 auto", "padding": `${v.padTopPage} 20px 48px`, "boxSizing": "border-box", "display": "flex", "flexDirection": "column", "gap": "28px" }}><div style={{ "display": "flex", "flexDirection": "column", "gap": "6px" }}><h1 style={{ "margin": "0", "fontSize": "28px", "fontWeight": "600", "letterSpacing": "-0.03em" }}>{v.pageTitle}</h1>
<p style={{ "margin": "0", "fontSize": "15px", "color": "#6B6963", "lineHeight": "1.5" }}>{v.pageSub}</p>
</div>
{v.isPend ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "28px" }}>{(v.pendGroups || []).map((g, g_i) => (<React.Fragment key={g_i}><section style={{ "display": "flex", "flexDirection": "column", "gap": "4px" }}><h2 style={{ "margin": "0 0 6px", "fontSize": "13px", "fontWeight": "500", "color": "#6B6963" }}>{g.label}</h2>
{(g.items || []).map((p, p_i) => (<React.Fragment key={p_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "14px", "padding": "14px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "width": "10px", "height": "10px", "borderRadius": "50%", "background": p.dot, "flex": "none" }} />
<span style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "3px" }}><span style={{ "fontSize": "15px", "fontWeight": "500" }}>{p.title}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963", "lineHeight": "1.4" }}>{p.sub}</span>
</span>
{p.hasAct ? (<><button onClick={p.act} style={{ "flex": "none", "height": "36px", "padding": "0 16px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "cursor": "pointer" }}>{p.actLabel}</button>
</>) : null}
</div>
</React.Fragment>))}
</section>
</React.Fragment>))}
</div>
</>) : null}
{v.isCal ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "24px" }}><section style={{ "display": "flex", "flexDirection": "column", "gap": "12px" }}><h2 style={{ "margin": "0", "fontSize": "17px", "fontWeight": "600" }}>{"Dezembro de 2026"}</h2>
<div style={{ "display": "grid", "gridTemplateColumns": "repeat(7,minmax(0,1fr))", "gap": "4px", "textAlign": "center" }}>{(v.weekdays || []).map((w, w_i) => (<React.Fragment key={w_i}><span style={{ "fontSize": "12px", "color": "#6B6963", "padding": "4px 0" }}>{w}</span>
</React.Fragment>))}
{(v.days || []).map((d, d_i) => (<React.Fragment key={d_i}><button onClick={d.pick} disabled={d.blank} aria-label={d.aria} aria-pressed={d.sel} style={{ "height": "46px", "border": "0", "borderRadius": "12px", "background": d.bg, "color": d.fg, "fontFamily": "inherit", "fontSize": "15px", "fontWeight": d.fw, "display": "flex", "flexDirection": "column", "alignItems": "center", "justifyContent": "center", "gap": "3px", "cursor": "pointer", "opacity": d.op }}>{d.n}<span style={{ "width": "5px", "height": "5px", "borderRadius": "50%", "background": d.dot }} />
</button>
</React.Fragment>))}
</div>
</section>
<section style={{ "display": "flex", "flexDirection": "column", "gap": "4px" }}><h2 style={{ "margin": "0 0 6px", "fontSize": "13px", "fontWeight": "500", "color": "#6B6963" }}>{v.calLabel}</h2>
{(v.calItems || []).map((e, e_i) => (<React.Fragment key={e_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "14px", "padding": "14px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "width": "44px", "flex": "none", "display": "flex", "flexDirection": "column", "alignItems": "center" }}><span style={{ "fontSize": "18px", "fontWeight": "600" }}>{e.d}</span>
<span style={{ "fontSize": "12px", "color": "#6B6963" }}>{"dez"}</span>
</span>
<span style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "15px", "fontWeight": "500" }}>{e.t}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963" }}>{e.s}</span>
</span>
</div>
</React.Fragment>))}
{v.calEmpty ? (<><span style={{ "fontSize": "15px", "color": "#6B6963", "padding": "14px 0" }}>{"Nada marcado para este dia."}</span>
</>) : null}
</section>
<button onClick={v.askReminder} style={{ "alignSelf": "flex-start", "height": "44px", "padding": "0 18px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Criar lembrete conversando"}</button>
</div>
</>) : null}
{v.isDocs ? (<><section style={{ "display": "flex", "flexDirection": "column" }}>{(v.docs || []).map((d, d_i) => (<React.Fragment key={d_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "14px", "padding": "14px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "width": "40px", "height": "40px", "borderRadius": "10px", "background": "#F1F0EC", "display": "flex", "alignItems": "center", "justifyContent": "center", "flex": "none" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#161616" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
<path d="M14 2v4a2 2 0 0 0 2 2h4" />
</svg>
</span>
<span style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "15px", "fontWeight": "500" }}>{d.name}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963" }}>{d.sub}</span>
</span>
<button onClick={d.open} style={{ "flex": "none", "height": "36px", "padding": "0 14px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Baixar"}</button>
</div>
</React.Fragment>))}
</section>
</>) : null}
{v.isMoney ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "28px" }}><section style={{ "display": "flex", "flexDirection": "column", "gap": "12px" }}><span style={{ "fontSize": "14px", "color": "#6B6963" }}>{"Você faturou em 2026"}</span>
<span style={{ "fontSize": "40px", "fontWeight": "600", "letterSpacing": "-0.035em", "marginTop": "-6px" }}>{v.billedStr}</span>
<div style={{ "height": "8px", "borderRadius": "4px", "background": "#ECEAE5", "overflow": "hidden" }}><div style={{ "height": "100%", "width": v.billedPct, "background": "#161616", "borderRadius": "4px" }} />
</div>
<span style={{ "fontSize": "15px", "lineHeight": "1.5" }}>{"Ainda pode faturar "}<b style={{ "fontWeight": "600" }}>{v.leftStr}</b>
{" este ano sem sair do MEI. O limite é R$ 81.000."}</span>
</section>
<section style={{ "display": "grid", "gridTemplateColumns": "repeat(2,minmax(0,1fr))", "gap": "12px" }}><div style={{ "padding": "16px", "border": "1px solid #ECEAE5", "borderRadius": "16px", "display": "flex", "flexDirection": "column", "gap": "4px" }}><span style={{ "fontSize": "14px", "color": "#6B6963" }}>{"Entrou em novembro"}</span>
<span style={{ "fontSize": "22px", "fontWeight": "600", "letterSpacing": "-0.02em" }}>{v.inStr}</span>
</div>
<div style={{ "padding": "16px", "border": "1px solid #ECEAE5", "borderRadius": "16px", "display": "flex", "flexDirection": "column", "gap": "4px" }}><span style={{ "fontSize": "14px", "color": "#6B6963" }}>{"Saiu em novembro"}</span>
<span style={{ "fontSize": "22px", "fontWeight": "600", "letterSpacing": "-0.02em" }}>{"R$ 1.320,00"}</span>
</div>
</section>
<section style={{ "display": "flex", "flexDirection": "column" }}><h2 style={{ "margin": "0 0 6px", "fontSize": "13px", "fontWeight": "500", "color": "#6B6963" }}>{"Últimos movimentos"}</h2>
{(v.moves || []).map((mv, mv_i) => (<React.Fragment key={mv_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "14px", "padding": "13px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "15px" }}>{mv.t}</span>
<span style={{ "fontSize": "13px", "color": "#6B6963" }}>{mv.d}</span>
</span>
<span style={{ "fontSize": "15px", "fontWeight": "500", "color": mv.fg }}>{mv.v}</span>
</div>
</React.Fragment>))}
</section>
<div style={{ "display": "flex", "gap": "8px", "flexWrap": "wrap" }}><button onClick={v.askIncome} style={{ "height": "44px", "padding": "0 18px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Anotar uma entrada"}</button>
<button onClick={v.askLimit} style={{ "height": "44px", "padding": "0 18px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "color": "#161616", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Simular dezembro"}</button>
<button onClick={v.askExpense} style={{ "height": "44px", "padding": "0 18px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "color": "#161616", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Anotar um gasto"}</button>
</div>
</div>
</>) : null}
{v.isPerfil ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "24px" }}><div style={{ "display": "flex", "alignItems": "center", "gap": "16px" }}><span style={{ "width": "64px", "height": "64px", "borderRadius": "50%", "background": "#161616", "color": "#FFFFFF", "display": "flex", "alignItems": "center", "justifyContent": "center", "fontSize": "22px", "fontWeight": "600", "flex": "none" }}>{"JA"}</span>
<span style={{ "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "19px", "fontWeight": "600" }}>{"Juliana Alves"}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963" }}>{"Cabeleireira em Madureira · MEI desde 2021"}</span>
</span>
</div>
<section style={{ "display": "flex", "flexDirection": "column" }}>{(v.profile || []).map((r, r_i) => (<React.Fragment key={r_i}><div style={{ "display": "flex", "justifyContent": "space-between", "gap": "16px", "padding": "14px 0", "borderBottom": "1px solid #ECEAE5", "fontSize": "15px" }}><span style={{ "color": "#6B6963" }}>{r.k}</span>
<span style={{ "textAlign": "right" }}>{r.v}</span>
</div>
</React.Fragment>))}
</section>
<section style={{ "display": "flex", "flexDirection": "column" }}><h2 style={{ "margin": "0 0 4px", "fontSize": "13px", "fontWeight": "500", "color": "#6B6963" }}>{"Sua empresa"}</h2>
{(v.company || []).map((r, r_i) => (<React.Fragment key={r_i}><div style={{ "display": "flex", "justifyContent": "space-between", "gap": "16px", "padding": "14px 0", "borderBottom": "1px solid #ECEAE5", "fontSize": "15px" }}><span style={{ "color": "#6B6963" }}>{r.k}</span>
<span style={{ "textAlign": "right" }}>{r.v}</span>
</div>
</React.Fragment>))}
</section>
<button onClick={v.askEdit} style={{ "alignSelf": "flex-start", "height": "44px", "padding": "0 18px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Pedir alteração no cadastro"}</button>
</div>
</>) : null}
{v.isConfig ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "28px" }}><section style={{ "display": "flex", "flexDirection": "column" }}>{(v.toggles || []).map((t, t_i) => (<React.Fragment key={t_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "16px", "padding": "14px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "15px", "fontWeight": "500" }}>{t.t}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963", "lineHeight": "1.4" }}>{t.s}</span>
</span>
<button onClick={t.flip} role="switch" aria-checked={t.on} aria-label={t.t} style={{ "width": "52px", "height": "32px", "flex": "none", "border": "0", "borderRadius": "16px", "background": t.bg, "padding": "3px", "display": "flex", "justifyContent": t.jc, "cursor": "pointer", "transition": "background .2s" }}><span style={{ "width": "26px", "height": "26px", "borderRadius": "50%", "background": "#FFFFFF", "boxShadow": "0 1px 3px rgba(0,0,0,.2)" }} />
</button>
</div>
</React.Fragment>))}
</section>
<section style={{ "display": "flex", "flexDirection": "column", "gap": "8px", "alignItems": "flex-start" }}><button onClick={v.askWipe} style={{ "height": "44px", "padding": "0 18px", "border": "1px solid #F3C9C4", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "color": "#B42318", "cursor": "pointer" }}>{"Apagar minhas conversas"}</button>
<button onClick={v.goHelp} style={{ "height": "44px", "padding": "0 18px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Central de ajuda"}</button>
<a href="/entrar" style={{ "display": "inline-flex", "alignItems": "center", "height": "44px", "padding": "0 4px", "fontSize": "15px", "color": "#161616", "textDecoration": "underline", "textUnderlineOffset": "3px" }}>{"Sair da conta"}</a>
</section>
</div>
</>) : null}
{v.isNotas ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "24px" }}><section style={{ "padding": "18px", "border": "1px solid #ECEAE5", "borderRadius": "16px", "display": "flex", "alignItems": "center", "gap": "16px", "flexWrap": "wrap" }}><span style={{ "flex": "1", "minWidth": "160px", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "14px", "color": "#6B6963" }}>{"Faturado em 2026"}</span>
<span style={{ "fontSize": "24px", "fontWeight": "600", "letterSpacing": "-0.02em" }}>{v.billedStr}</span>
</span>
<button onClick={v.askNota} style={{ "height": "44px", "padding": "0 20px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Emitir nota"}</button>
</section>
<section style={{ "display": "flex", "flexDirection": "column" }}><h2 style={{ "margin": "0 0 6px", "fontSize": "13px", "fontWeight": "500", "color": "#6B6963" }}>{"Notas recentes"}</h2>
{(v.notas || []).map((n, n_i) => (<React.Fragment key={n_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "14px", "padding": "14px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "width": "40px", "height": "40px", "borderRadius": "10px", "background": "#F1F0EC", "display": "flex", "alignItems": "center", "justifyContent": "center", "flex": "none" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#161616" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2-3 2ZM8 8h8M8 12h8M8 16h5" />
</svg>
</span>
<span style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "15px", "fontWeight": "500" }}>{n.name}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963" }}>{n.sub}</span>
</span>
<button onClick={n.open} style={{ "flex": "none", "height": "36px", "padding": "0 14px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Baixar"}</button>
</div>
</React.Fragment>))}
{v.notasEmpty ? (<><span style={{ "fontSize": "15px", "color": "#6B6963", "padding": "14px 0" }}>{"Você ainda não emitiu nenhuma nota. Peça no chat e eu preparo."}</span>
</>) : null}
</section>
</div>
</>) : null}
{v.isDas ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "28px" }}><section style={{ "padding": "20px", "border": "1px solid #E3E1DC", "borderRadius": "20px", "display": "flex", "flexDirection": "column", "gap": "16px" }}><div style={{ "display": "flex", "alignItems": "flex-start", "justifyContent": "space-between", "gap": "12px" }}><span style={{ "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "18px", "fontWeight": "600", "letterSpacing": "-0.02em" }}>{"DAS de novembro"}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963" }}>{v.dasSub}</span>
</span>
<span style={{ "flex": "none", "height": "26px", "padding": "0 10px", "borderRadius": "999px", "background": v.dasBg, "color": v.dasFg, "fontSize": "13px", "fontWeight": "500", "display": "flex", "alignItems": "center" }}>{v.dasLab}</span>
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "10px" }}>{(v.dasSteps || []).map((p, p_i) => (<React.Fragment key={p_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "12px", "fontSize": "14px" }}><span style={{ "width": "20px", "height": "20px", "boxSizing": "border-box", "borderRadius": "50%", "background": p.bg, "border": `1.5px solid ${p.bd}`, "color": "#FFFFFF", "display": "flex", "alignItems": "center", "justifyContent": "center", "fontSize": "11px", "fontWeight": "600" }}>{p.sym}</span>
<span style={{ "color": p.fg }}>{p.t}</span>
</div>
</React.Fragment>))}
</div>
<div style={{ "display": "flex", "gap": "8px", "flexWrap": "wrap" }}>{v.dasIsOpen ? (<><button onClick={v.payDas} style={{ "height": "44px", "padding": "0 20px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Pagar com Pix"}</button>
</>) : null}
{v.dasIsPix ? (<><button onClick={v.copyDas} style={{ "height": "44px", "padding": "0 20px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Copiar código Pix"}</button>
<button onClick={v.paidDas} style={{ "height": "44px", "padding": "0 20px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "color": "#161616", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Já paguei no banco"}</button>
</>) : null}
{v.dasIsPaid ? (<><button onClick={v.seeProof} style={{ "height": "44px", "padding": "0 20px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "color": "#161616", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Ver comprovante"}</button>
</>) : null}
</div>
</section>
{v.lateUnknown ? (<><section style={{ "padding": "16px 18px", "border": "1px dashed #CFCBC2", "borderRadius": "16px", "display": "flex", "alignItems": "center", "gap": "14px", "flexWrap": "wrap" }}><span style={{ "flex": "1", "minWidth": "180px", "fontSize": "15px", "lineHeight": "1.45" }}>{"Ainda não conferi os meses anteriores. Quer que eu veja se tem algo atrasado?"}</span>
<button onClick={v.checkLate} style={{ "height": "40px", "padding": "0 16px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Conferir agora"}</button>
</section>
</>) : null}
{v.lateOpen ? (<><section style={{ "padding": "16px 18px", "border": "1px solid #F3C9C4", "background": "#FDF2F1", "borderRadius": "16px", "display": "flex", "alignItems": "center", "gap": "14px", "flexWrap": "wrap" }}><span style={{ "flex": "1", "minWidth": "180px", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "15px", "fontWeight": "600", "color": "#7A1A12" }}>{"DAS de julho em atraso"}</span>
<span style={{ "fontSize": "14px", "color": "#7A1A12" }}>{"R$ 84,02 com juros. Quanto antes pagar, menos juros."}</span>
</span>
<button onClick={v.fixLate} style={{ "height": "40px", "padding": "0 16px", "border": "0", "borderRadius": "999px", "background": "#161616", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#FFFFFF", "cursor": "pointer" }}>{"Resolver"}</button>
</section>
</>) : null}
{v.latePix ? (<><section style={{ "padding": "16px 18px", "border": "1px solid #ECEAE5", "borderRadius": "16px", "display": "flex", "alignItems": "center", "gap": "14px", "flexWrap": "wrap" }}><span style={{ "flex": "1", "minWidth": "180px", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "15px", "fontWeight": "600" }}>{"DAS de julho"}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963" }}>{"Pix gerado. Esperando o pagamento cair."}</span>
</span>
<button onClick={v.paidLate} style={{ "height": "40px", "padding": "0 16px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Já paguei no banco"}</button>
</section>
</>) : null}
<section style={{ "display": "flex", "flexDirection": "column" }}><h2 style={{ "margin": "0 0 6px", "fontSize": "13px", "fontWeight": "500", "color": "#6B6963" }}>{"Meses anteriores"}</h2>
{(v.hist || []).map((h, h_i) => (<React.Fragment key={h_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "14px", "padding": "13px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "15px" }}>{h.t}</span>
<span style={{ "fontSize": "13px", "color": "#6B6963" }}>{h.d}</span>
</span>
<span style={{ "fontSize": "14px", "fontWeight": "500", "color": h.fg }}>{h.v}</span>
</div>
</React.Fragment>))}
</section>
</div>
</>) : null}
{v.isAvisos ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "28px" }}><section style={{ "display": "flex", "flexDirection": "column" }}><div style={{ "display": "flex", "alignItems": "center", "justifyContent": "space-between", "marginBottom": "6px" }}><h2 style={{ "margin": "0", "fontSize": "13px", "fontWeight": "500", "color": "#6B6963" }}>{"Chegou para você"}</h2>
<button onClick={v.markAll} style={{ "height": "32px", "padding": "0 10px", "border": "0", "background": "none", "borderRadius": "8px", "fontFamily": "inherit", "fontSize": "13px", "color": "#4A4843", "textDecoration": "underline", "textUnderlineOffset": "3px", "cursor": "pointer" }}>{"Marcar tudo como lido"}</button>
</div>
{(v.avItems || []).map((a, a_i) => (<React.Fragment key={a_i}><div style={{ "display": "flex", "alignItems": "flex-start", "gap": "14px", "padding": "14px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "width": "8px", "height": "8px", "borderRadius": "50%", "background": a.dot, "flex": "none", "marginTop": "7px" }} />
<span style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "3px" }}><span style={{ "fontSize": "15px", "fontWeight": a.fw }}>{a.t}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963", "lineHeight": "1.4" }}>{a.s}</span>
<span style={{ "fontSize": "12.5px", "color": "#8C8A84" }}>{a.when}</span>
</span>
{a.hasAct ? (<><button onClick={a.act} style={{ "flex": "none", "height": "36px", "padding": "0 16px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "cursor": "pointer" }}>{a.label}</button>
</>) : null}
</div>
</React.Fragment>))}
{v.avAllRead ? (<><span style={{ "fontSize": "14px", "color": "#157347", "padding": "14px 0" }}>{"Tudo lido por aqui."}</span>
</>) : null}
</section>
<section style={{ "display": "flex", "flexDirection": "column" }}><h2 style={{ "margin": "0 0 6px", "fontSize": "13px", "fontWeight": "500", "color": "#6B6963" }}>{"Lembretes que eu faço por você"}</h2>
{(v.rem || []).map((r, r_i) => (<React.Fragment key={r_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "14px", "padding": "13px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "15px" }}>{r.t}</span>
<span style={{ "fontSize": "13px", "color": "#6B6963" }}>{r.s}</span>
</span>
</div>
</React.Fragment>))}
<button onClick={v.goConfigFromAvisos} style={{ "alignSelf": "flex-start", "marginTop": "14px", "height": "44px", "padding": "0 18px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Ajustar lembretes"}</button>
</section>
</div>
</>) : null}
{v.isServ ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "20px" }}><section style={{ "display": "flex", "flexDirection": "column" }}>{(v.svc || []).map((x, x_i) => (<React.Fragment key={x_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "14px", "padding": "16px 0", "borderBottom": "1px solid #ECEAE5", "flexWrap": "wrap" }}><span style={{ "flex": "1", "minWidth": "200px", "display": "flex", "flexDirection": "column", "gap": "4px" }}><span style={{ "display": "flex", "alignItems": "center", "gap": "10px", "flexWrap": "wrap" }}><span style={{ "fontSize": "15px", "fontWeight": "600" }}>{x.t}</span>
<span style={{ "height": "22px", "padding": "0 9px", "borderRadius": "999px", "background": x.bg, "color": x.fg, "fontSize": "12px", "fontWeight": "500", "display": "flex", "alignItems": "center" }}>{x.lab}</span>
</span>
<span style={{ "fontSize": "14px", "color": "#6B6963", "lineHeight": "1.4" }}>{x.s}</span>
</span>
<button onClick={x.run} style={{ "flex": "none", "height": "38px", "padding": "0 16px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "14px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{x.btn}</button>
</div>
</React.Fragment>))}
</section>
<p style={{ "margin": "0", "fontSize": "13px", "lineHeight": "1.5", "color": "#6B6963" }}>{"Serviços da Prefeitura do Rio, pelo Carioca Digital. O Emprio não é um órgão público e só age depois do seu ok."}</p>
</div>
</>) : null}
{v.isAjuda ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "24px" }}><section style={{ "display": "flex", "flexDirection": "column" }}>{(v.faq || []).map((f, f_i) => (<React.Fragment key={f_i}><details style={{ "borderBottom": "1px solid #ECEAE5", "padding": "16px 0" }}><summary style={{ "display": "flex", "justifyContent": "space-between", "gap": "16px", "fontSize": "16px", "fontWeight": "500", "minHeight": "28px", "cursor": "pointer" }}>{f.q}<span aria-hidden="true" style={{ "fontSize": "20px", "color": "#6B6963", "lineHeight": "1" }}>{"+"}</span>
</summary>
<p style={{ "margin": "10px 0 0", "fontSize": "15px", "lineHeight": "1.6", "color": "#4A4843" }}>{f.a}</p>
</details>
</React.Fragment>))}
</section>
<section style={{ "display": "flex", "gap": "8px", "flexWrap": "wrap" }}><button onClick={v.askHelp} style={{ "height": "44px", "padding": "0 18px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Perguntar ao Emprio"}</button>
<button onClick={v.person} style={{ "height": "44px", "padding": "0 18px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "color": "#161616", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Falar com uma pessoa"}</button>
</section>
</div>
</>) : null}
{v.isConvs ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "16px" }}><div style={{ "display": "flex", "alignItems": "center", "gap": "10px", "height": "48px", "padding": "0 16px", "border": "1px solid #E3E1DC", "borderRadius": "14px" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#6B6963" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" />
<path d="m20 20-3.5-3.5" />
</svg>
<label htmlFor="qconv" style={{ "position": "absolute", "width": "1px", "height": "1px", "overflow": "hidden", "clip": "rect(0 0 0 0)" }}>{"Buscar conversas"}</label>
<input id="qconv" value={v.q} onChange={v.onQ} placeholder="Buscar nas conversas" style={{ "flex": "1", "minWidth": "0", "height": "44px", "border": "0", "outline": "none", "background": "none", "fontFamily": "inherit", "fontSize": "16px", "color": "#161616" }} />
</div>
<section style={{ "display": "flex", "flexDirection": "column" }}>{(v.convList || []).map((c, c_i) => (<React.Fragment key={c_i}><div style={{ "display": "flex", "alignItems": "center", "gap": "8px", "borderBottom": "1px solid #ECEAE5" }}><button onClick={c.open} style={{ "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "2px", "padding": "14px 0", "border": "0", "background": "none", "fontFamily": "inherit", "textAlign": "left", "cursor": "pointer" }}><span style={{ "fontSize": "15px", "fontWeight": "500", "color": "#161616" }}>{c.title}</span>
<span style={{ "fontSize": "13px", "color": "#6B6963", "whiteSpace": "nowrap", "overflow": "hidden", "textOverflow": "ellipsis" }}>{c.sub}</span>
</button>
<button onClick={c.del} aria-label="Apagar conversa" style={{ "width": "44px", "height": "44px", "flex": "none", "border": "0", "background": "none", "borderRadius": "10px", "color": "#6B6963", "display": "flex", "alignItems": "center", "justifyContent": "center", "cursor": "pointer" }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
</svg>
</button>
</div>
</React.Fragment>))}
{v.convEmpty ? (<><div style={{ "display": "flex", "flexDirection": "column", "alignItems": "flex-start", "gap": "12px", "padding": "20px 0" }}><span style={{ "fontSize": "15px", "color": "#6B6963" }}>{"Nenhuma conversa por aqui."}</span>
<button onClick={v.newFromList} style={{ "height": "44px", "padding": "0 18px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "cursor": "pointer" }}>{"Começar uma conversa"}</button>
</div>
</>) : null}
</section>
</div>
</>) : null}
</div>
</div>
</>) : null}
</div>
{v.hasModal ? (<><div style={{ "position": "absolute", "inset": "0", "zIndex": "40", "display": "flex", "alignItems": v.modalAlign, "justifyContent": "center", "padding": v.modalPad }}><button onClick={v.closeModal} aria-label="Fechar" style={{ "position": "absolute", "inset": "0", "border": "0", "padding": "0", "background": "rgba(22,22,22,.38)", "cursor": "pointer" }} />
<div role="dialog" aria-label={v.modal.title} style={{ "position": "relative", "width": "100%", "maxWidth": "420px", "background": "#FFFFFF", "borderRadius": "20px", "padding": "24px", "boxSizing": "border-box", "display": "flex", "flexDirection": "column", "gap": "12px", "boxShadow": "0 20px 60px rgba(22,22,22,.2)" }}><h2 style={{ "margin": "0", "fontSize": "19px", "fontWeight": "600", "letterSpacing": "-0.02em" }}>{v.modal.title}</h2>
<p style={{ "margin": "0", "fontSize": "15px", "lineHeight": "1.55", "color": "#4A4843" }}>{v.modal.body}</p>
<div style={{ "display": "flex", "gap": "8px", "marginTop": "8px" }}><button onClick={v.closeModal} style={{ "flex": "1", "height": "44px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "color": "#161616", "cursor": "pointer" }}>{"Cancelar"}</button>
<button onClick={v.modalOk} style={{ "flex": "1", "height": "44px", "border": "0", "borderRadius": "999px", "background": v.modal.okBg, "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "500", "color": "#FFFFFF", "cursor": "pointer" }}>{v.modal.ok}</button>
</div>
</div>
</div>
</>) : null}
{v.hasToast ? (<><div role="status" style={{ "position": "absolute", "left": "50%", "bottom": "110px", "transform": "translateX(-50%)", "zIndex": "50", "display": "flex", "alignItems": "center", "gap": "8px", "padding": "10px 16px", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontSize": "14px", "fontWeight": "500", "whiteSpace": "nowrap", "boxShadow": "0 8px 24px rgba(22,22,22,.2)" }}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#7DDBA3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" />
</svg>
{v.toast}</div>
</>) : null}
</div>
    </>
  );
}

class Logic extends DCLogic {
  constructor(...a) { super(...a); this.T = []; this.state = this.init(); }
  init() {
    const start = (this.props && this.props.start) || 'chat';
    return {
      view: start, cur: null, text: '', thinking: false, thinkText: '', phase: 0, drawer: false, narrow: false,
      modal: null, toast: '', calDay: 20, billed: 67200, monthIn: 6150, q: '',
      das: 'open', iss: 'open', late: 'unknown', gov: false, lic: 'none', flow: null, nextNota: 138, read: {},
      set: { wpp: true, antes: true, grande: false, semanal: false },
      docs: [
        { id: 'd137', name: 'Nota fiscal nº 137', sub: 'Salão Estilo Madureira · 14 nov · R$ 450,00' },
        { id: 'd136', name: 'Nota fiscal nº 136', sub: 'Espaço Bela Rocha · 3 nov · R$ 620,00' },
        { id: 'dout', name: 'Comprovante do DAS de outubro', sub: 'Pago em 18 nov · R$ 80,90' },
        { id: 'ccmei', name: 'Certificado do MEI', sub: 'Seu documento oficial de MEI' }
      ],
      convs: [
        { id: 'c1', title: 'DAS de outubro', msgs: [{ id: 1, role: 'user', text: 'Já paguei o DAS de outubro?' }, { id: 2, role: 'ai', text: 'Sim! Seu DAS de outubro foi pago no dia 18 de novembro. Está tudo em dia.' }] },
        { id: 'c2', title: 'Nota para o Salão Estilo', msgs: [{ id: 1, role: 'user', text: 'Emite uma nota de 450 pro Salão Estilo' }, { id: 2, role: 'ai', text: 'Feito! Emiti a nota para o Salão Estilo Madureira.', card: { type: 'doc', name: 'Nota fiscal nº 137', sub: 'R$ 450,00 · 14 de novembro' } }] },
        { id: 'c3', title: 'Preciso de alvará?', msgs: [{ id: 1, role: 'user', text: 'Preciso de alvará pra atender em casa?' }, { id: 2, role: 'ai', text: 'Para atender clientes em casa no Rio, normalmente você precisa da licença de funcionamento da Prefeitura. Como cabeleireira usa produtos químicos, também costuma ser pedida a licença da Vigilância Sanitária.\n\nOs dois pedidos são feitos pelo Carioca Digital. Posso te mostrar o passo a passo quando quiser.', source: 'Fonte: Prefeitura do Rio, Carioca Digital' }] }
      ]
    };
  }
  componentDidMount() {
    this.onR = () => { const n = window.innerWidth < 760; if (n !== this.state.narrow) this.setState({ narrow: n }); };
    this.onR(); window.addEventListener('resize', this.onR);
    this.tick = setInterval(() => { if (this.state.thinking) this.setState({ phase: (this.state.phase + 1) % 3 }); }, 350);
    const st = this.props && this.props.start;
    if (st && st !== 'chat' && this.state.view === 'chat') this.setState({ view: st });
  }
  componentWillUnmount() { window.removeEventListener('resize', this.onR); clearInterval(this.tick); this.T.forEach(clearTimeout); }
  later(f, t) { this.T.push(setTimeout(f, t)); }
  brl(n) { const p = Math.abs(n).toFixed(2).split('.'); return 'R$ ' + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + p[1]; }
  num(t) { const m = String(t).replace(/\./g, '').match(/(\d+)(?:,(\d{1,2}))?/); return m ? parseFloat(m[1] + '.' + (m[2] || '0')) : 0; }
  say(m) { this.setState({ toast: m }); this.later(() => this.setState({ toast: '' }), 1900); }
  copy(t, m) { try { navigator.clipboard && navigator.clipboard.writeText(t).catch(() => {}); } catch (e) {} this.say(m); }
  bottom() { this.later(() => { const e = document.getElementById('chatScroll'); if (e) e.scrollTop = e.scrollHeight; }, 40); }
  go(v) { this.setState({ view: v, drawer: false }); }
  conv() { return this.state.convs.filter((c) => c.id === this.state.cur)[0]; }
  push(msg, extra) {
    const s = this.state; let convs = s.convs; let cur = s.cur;
    if (!cur || !convs.some((c) => c.id === cur)) { cur = 'n' + Date.now(); convs = [{ id: cur, title: (extra && extra.title) || 'Nova conversa', msgs: [] }].concat(convs); }
    msg.id = Date.now() + Math.random();
    convs = convs.map((c) => c.id === cur ? Object.assign({}, c, { msgs: c.msgs.concat([msg]) }) : c);
    this.setState(Object.assign({ convs: convs, cur: cur, view: 'chat', drawer: false }, (extra && extra.state) || {}));
    this.bottom();
  }
  patchCard(msgId, patch) {
    const convs = this.state.convs.map((c) => c.id !== this.state.cur ? c : Object.assign({}, c, { msgs: c.msgs.map((m) => m.id === msgId ? Object.assign({}, m, { card: Object.assign({}, m.card, patch) }) : m) }));
    this.setState({ convs: convs });
  }
  think(texts, done) {
    this.setState({ thinking: true, thinkText: texts[0] });
    texts.slice(1).forEach((t, i) => this.later(() => this.setState({ thinkText: t }), 800 * (i + 1)));
    this.later(() => { this.setState({ thinking: false }); done(); }, 800 * texts.length + 300);
    this.bottom();
  }
  ai(m) { this.push(Object.assign({ role: 'ai' }, m)); }
  intent(t) {
    const l = t.toLowerCase();
    if (/formaliz|abrir (um |o |meu )?mei|virar mei|sem cnpj|n[aã]o tenho (mei|cnpj)/.test(l)) return 'formal';
    if (/regulariz|situa[cç][aã]o.*prefeitura|certid[aã]o|d[ií]vida ativa/.test(l)) return 'regul';
    if (/atrasad|atraso|devendo|algo pendente|estou em dia|pagamentos? pendente/.test(l)) return 'late';
    if (/das|boleto|guia|pagar/.test(l)) return 'das';
    if (/cobran|prefeitura|carta|notifica|iss/.test(l)) return 'iss';
    if (/nota/.test(l)) return 'nota';
    if (/fatur|quanto|limite/.test(l)) return 'fatur';
    if (/alvar|licen/.test(l)) return 'licenca';
    if (/lembr/.test(l)) return 'lembrete';
    if (/gasto|gastei|despesa/.test(l)) return 'gasto';
    if (/entrada|recebi|ganhei/.test(l)) return 'entrada';
    if (/cadastro|endere|alterar/.test(l)) return 'cadastro';
    return 'outro';
  }
  titles() { return { das: 'Pagar DAS de novembro', iss: 'Cobrança da Prefeitura', nota: 'Emitir nota fiscal', fatur: 'Quanto já faturei', licenca: 'Licenças no Rio', lembrete: 'Lembretes', gasto: 'Anotar gasto', entrada: 'Anotar entrada', cadastro: 'Alterar cadastro', late: 'Pagamentos atrasados', formal: 'Abrir meu MEI', regul: 'Regularizar na Prefeitura', outro: 'Conversa' }; }
  ask(text, attach) {
    const s = this.state;
    if (s.thinking) return;
    if (s.flow === 'nota_text') {
      const val = this.num(text); const cli = text.replace(/[\d.,]+|reais|r\$/gi, '').replace(/[\s,]+$/g, '').trim() || 'Cliente';
      this.push({ role: 'user', text: text }, { state: { text: '', flow: null } });
      return this.think(['Estou preparando sua nota'], () => this.confirmNota(cli, val || 0));
    }
    const it = this.intent(text + (attach ? ' carta' : ''));
    this.push({ role: 'user', text: text, attach: attach || '' }, { title: this.titles()[it], state: { text: '' } });
    this.reply(it);
  }
  confirmNota(cli, val) {
    this.ai({ text: 'Confere os dados antes de eu emitir?', card: { type: 'confirm', title: 'Nota fiscal de serviço', lines: [{ k: 'Para', v: cli }, { k: 'Serviço', v: 'Corte e coloração' }, { k: 'Valor', v: this.brl(val) }, { k: 'Onde', v: 'Nota Carioca, da Prefeitura' }], ok: 'Emitir nota', action: 'nota', status: 'open', data: { cli: cli, val: val } } });
  }
  reply(it) {
    const s = this.state; const brl = (n) => this.brl(n); const ai = (m) => this.ai(m);
    if (it === 'das') {
      if (s.das === 'paid') return this.think(['Estou consultando suas obrigações'], () => ai({ text: 'Seu DAS de novembro já está pago. Está tudo em dia por aqui. O próximo vence em janeiro e eu te aviso antes.' }));
      if (s.das !== 'open') return this.think(['Estou consultando suas obrigações'], () => ai({ text: 'O código Pix do DAS de novembro já está pronto. Assim que o pagamento cair, eu marco como pago e te aviso.', card: { type: 'pix' } }));
      this.think(['Estou consultando suas obrigações'], () => ai({ text: 'Seu DAS de novembro está aberto. É o pagamento mensal do MEI: nele já vão o INSS e o imposto da Prefeitura.\n\nQuer que eu gere o Pix?', card: { type: 'confirm', title: 'Pagar DAS de novembro', lines: [{ k: 'Valor', v: 'R$ 80,90' }, { k: 'Vence em', v: '20 de dezembro' }, { k: 'Forma', v: 'Pix' }], ok: 'Gerar Pix', action: 'das', status: 'open' }, source: 'Valor calculado pela Receita Federal' }));
    } else if (it === 'iss') {
      this.think(['Estou lendo sua carta', 'Estou conferindo seus pagamentos'], () => ai({ text: 'Boa notícia: você não deve esse valor.\n\nA Prefeitura cobrou R$ 412,80 de ISS, que é o imposto sobre serviços. Só que, como MEI, você já paga esse imposto todo mês dentro do DAS. E o DAS de setembro está pago.\n\nPreparei um pedido para cancelar a cobrança. Posso enviar?', card: { type: 'confirm', title: 'Pedir cancelamento da cobrança', lines: [{ k: 'Para', v: 'Prefeitura do Rio' }, { k: 'Valor contestado', v: 'R$ 412,80' }, { k: 'Vai junto', v: 'Certificado do MEI e DAS pagos' }], ok: 'Enviar pedido', action: 'iss', status: 'open' }, source: 'Fonte: Lei do MEI (Lei Complementar 123/2006, art. 18-A)' }));
    } else if (it === 'nota') {
      this.think(['Estou preparando sua nota'], () => ai({ text: 'Para quem é a nota?', chips: [{ l: 'Salão Estilo Madureira', k: 'nota_cli' }, { l: 'Espaço Bela Rocha', k: 'nota_cli' }, { l: 'Outro cliente', k: 'nota_outro' }] }));
    } else if (it === 'fatur') {
      const p = s.billed / 810;
      this.think(['Estou somando suas notas do ano'], () => ai({ text: 'Em 2026 você já faturou ' + brl(s.billed) + '. Ainda dá para faturar ' + brl(81000 - s.billed) + ' até dezembro sem sair do MEI.\n\nDezembro costuma ser forte em salão. Eu te aviso antes de você chegar perto do limite.', bar: { w: Math.min(100, p) + '%', l: Math.round(p) + '% do limite', r: 'R$ 81.000' }, chips: [{ l: 'Simular dezembro', k: 'lim_sim' }, { l: 'E se eu passar do limite?', k: 'lim_passar' }] }));
    } else if (it === 'licenca') {
      this.think(['Estou vendo o que vale para o Rio'], () => ai({ text: 'Para atender clientes no Rio, normalmente você precisa da licença de funcionamento da Prefeitura. Como cabeleireira usa produtos químicos, também costuma ser pedida a licença da Vigilância Sanitária.\n\nOs dois pedidos são feitos pelo Carioca Digital.', chips: ['Me mostra o passo a passo', 'Quanto custa?', { l: 'Preparar meu pedido', k: 'reg_lic' }], source: 'Fonte: Prefeitura do Rio, Carioca Digital' }));
    } else if (it === 'lembrete') {
      this.think(['Estou ajustando seus lembretes'], () => ai({ text: 'Combinado. Vou te lembrar pelo WhatsApp 3 dias antes de cada vencimento. O próximo é o DAS, no dia 17 de dezembro.' }));
    } else if (it === 'gasto') {
      this.think(['Um instante'], () => ai({ text: 'Me diz quanto foi e com o quê. Se tiver recibo, manda uma foto que eu anoto pra você.', chips: ['R$ 180 em tinturas', 'R$ 60 de transporte'] }));
    } else if (it === 'entrada') {
      this.think(['Um instante'], () => ai({ text: 'Me diz o valor e de quem você recebeu. Se for de empresa, posso já emitir a nota também.', chips: ['R$ 300 da Bela Rocha', 'R$ 120 de cliente particular'] }));
    } else if (it === 'cadastro') {
      this.think(['Estou abrindo seu cadastro'], () => ai({ text: 'O que você quer mudar? Pode ser endereço, telefone ou o tipo de serviço que você faz. Antes de enviar qualquer mudança, eu te mostro tudo para você confirmar.', chips: ['Mudei de endereço', 'Troquei de telefone'] }));
    } else if (it === 'late') {
      if (s.gov) return this.lateResult();
      this.think(['Estou preparando a consulta'], () => ai({ text: 'Para ver seus pagamentos na Receita Federal, preciso da sua autorização. Você entra com o gov.br, no site oficial, e eu só leio o que é do seu MEI. Eu não vejo a sua senha e você pode retirar a autorização quando quiser.', card: { type: 'handoff', title: 'Autorizar consulta no gov.br', sub: 'Você vai ao site oficial do gov.br e volta para cá em seguida.', site: 'gov.br', ok: 'Ir para o gov.br', status: 'open', action: 'gov_late' } }));
    } else if (it === 'regul') {
      if (s.gov) return this.regulResult();
      this.think(['Estou preparando a consulta'], () => ai({ text: 'Para conferir sua situação na Prefeitura do Rio, preciso que você entre com o gov.br. Assim eu consulto só o que é do seu MEI, com a sua autorização.', card: { type: 'handoff', title: 'Autorizar consulta no gov.br', sub: 'Você vai ao site oficial do gov.br e volta para cá em seguida.', site: 'gov.br', ok: 'Ir para o gov.br', status: 'open', action: 'gov_regul' } }));
    } else if (it === 'formal') {
      this.think(['Um instante'], () => ai({ text: 'Vou te ajudar a abrir seu MEI. É gratuito e costuma levar uns 10 minutos. Qual é o seu trabalho?', chips: [{ l: 'Cabeleireira', k: 'formal_ativ' }, { l: 'Eletricista', k: 'formal_ativ' }, { l: 'Manicure', k: 'formal_ativ' }, { l: 'Entregador', k: 'formal_ativ' }, { l: 'Outro', k: 'formal_ativ' }] }));
    } else {
      this.think(['Um instante'], () => ai({ text: 'Anotado! Posso te ajudar com DAS, notas fiscais, cobranças, licenças, seu faturamento e lembretes. É só me contar o que você precisa.' }));
    }
  }
  lateResult() {
    const s = this.state; const ai = (m) => this.ai(m);
    if (s.late === 'pix' || s.late === 'paid') return this.think(['Estou conferindo seus pagamentos'], () => ai({ text: s.late === 'paid' ? 'Está tudo em dia. O DAS de julho foi pago e não há mais nada atrasado.' : 'O único atrasado era o DAS de julho, e o Pix dele já está gerado. Assim que cair, eu te aviso.', card: s.late === 'pix' ? { type: 'pix' } : undefined }));
    this.think(['Estou consultando a Receita', 'Estou conferindo mês a mês'], () => {
      this.setState({ late: 'open' });
      ai({ text: 'Olhei os últimos meses. Está tudo pago, menos um: o DAS de julho venceu em 20 de agosto e continua aberto. Com os juros, são R$ 84,02.\n\nQuanto antes pagar, menos juros acumulam.', card: { type: 'list', title: 'Seus DAS dos últimos meses', items: [{ t: 'DAS de julho', s: 'Venceu em 20 de agosto', v: 'R$ 84,02', st: 'late' }, { t: 'DAS de agosto', s: 'Pago em 19 de setembro', v: 'Pago', st: 'ok' }, { t: 'DAS de setembro', s: 'Pago em 17 de outubro', v: 'Pago', st: 'ok' }, { t: 'DAS de outubro', s: 'Pago em 18 de novembro', v: 'Pago', st: 'ok' }] }, chips: [{ l: 'Gerar guia atualizada', k: 'late_gen' }, { l: 'Lembrar depois', k: 'later' }], source: 'Fonte: consulta à Receita Federal, com a sua autorização' });
    });
  }
  regulResult() {
    const s = this.state; const ai = (m) => this.ai(m);
    this.think(['Estou conferindo sua situação na Prefeitura', 'Estou vendo o que falta'], () => {
      const lic = s.lic === 'none' ? { s: 'Ainda não encontrei o pedido', st: 'todo' } : s.lic === 'draft' ? { s: 'Rascunho pronto, falta você enviar', st: 'you' } : { s: 'Pedido enviado, aguardando', st: 'wait' };
      const iss = s.iss === 'open' ? { s: 'Cobrança de R$ 412,80 que dá para cancelar', st: 'you' } : { s: 'Pedido de cancelamento enviado', st: 'wait' };
      ai({ text: 'Dei uma olhada no que a Prefeitura costuma pedir de um MEI cabeleireiro. Sua situação hoje:', card: { type: 'steps', title: 'Sua situação na Prefeitura do Rio', items: [{ t: 'Inscrição municipal', s: 'Em dia', st: 'done' }, { t: 'Cobrança de ISS', s: iss.s, st: iss.st }, { t: 'Licença de funcionamento', s: lic.s, st: lic.st }, { t: 'Licença da Vigilância Sanitária', s: 'Costuma ser pedida para quem usa químicos', st: 'todo' }, { t: 'Certidão de débitos municipais', s: 'Posso pedir quando você quiser', st: 'todo' }] }, chips: [{ l: 'Começar pela licença', k: 'reg_lic' }, { l: 'Resolver a cobrança', k: 'reg_iss' }, { l: 'Pedir certidão de débitos', k: 'reg_cert' }], source: 'Fonte: Prefeitura do Rio, Carioca Digital' });
    });
  }
  chip(label, key) {
    if (this.state.thinking) return;
    this.push({ role: 'user', text: label });
    if (key) return this.flow(key, label);
    const l = label.toLowerCase();
    if (/r\$/.test(l)) {
      const g = /tintura|transporte/.test(l);
      return this.think(['Estou anotando'], () => this.push({ role: 'ai', text: g ? 'Anotado como gasto do negócio: ' + label + '. Isso ajuda a saber quanto sobra de verdade no fim do mês.' : 'Anotado como entrada: ' + label + '. Já somei no seu faturamento do ano.' }));
    }
    if (/passo/.test(l)) return this.think(['Estou preparando o passo a passo'], () => this.push({ role: 'ai', text: '1. Entre no Carioca Digital com sua conta gov.br.\n2. Procure por "Licença de funcionamento".\n3. Informe o CNPJ do seu MEI. Os dados aparecem sozinhos.\n4. Confirme o endereço onde você atende.\n\nSe quiser, eu preencho tudo e te mostro antes de enviar.', source: 'Fonte: Prefeitura do Rio, Carioca Digital' }));
    if (/custa/.test(l)) return this.think(['Estou conferindo as taxas'], () => this.push({ role: 'ai', text: 'Para MEI, a licença de funcionamento costuma ter taxas reduzidas ou isentas. O valor exato aparece no Carioca Digital antes de você pagar qualquer coisa. Eu te mostro antes, prometo.' }));
    this.think(['Um instante'], () => this.push({ role: 'ai', text: 'Certo. Me passa os novos dados e eu preparo a alteração. Nada é enviado sem a sua confirmação.' }));
  }
  flow(k, label) {
    const s = this.state; const ai = (m) => this.ai(m); const brl = (n) => this.brl(n);
    if (k === 'nota_cli') { this.setState({ lastCli: label }); return this.think(['Um instante'], () => ai({ text: 'Qual foi o valor do serviço?', chips: [{ l: 'R$ 450,00, como da última vez', k: 'nota_val' }, { l: 'R$ 620,00', k: 'nota_val' }, { l: 'Outro valor', k: 'nota_outro' }] })); }
    if (k === 'nota_outro') { this.setState({ flow: 'nota_text' }); return this.think(['Um instante'], () => ai({ text: 'Pode escrever o nome do cliente e o valor, do jeito que for mais fácil. Por exemplo: "Maria Souza, 300 reais".' })); }
    if (k === 'nota_val') return this.think(['Estou preparando sua nota'], () => this.confirmNota(s.lastCli || 'Salão Estilo Madureira', this.num(label)));
    if (k === 'nota_new') return this.reply('nota');
    if (k === 'go_notas') { this.go('notas'); return; }
    if (k === 'late_gen') return this.think(['Estou calculando os juros'], () => ai({ text: 'Calculei o valor atualizado, com os juros até hoje. Confere?', card: { type: 'confirm', title: 'Pagar DAS de julho (atrasado)', lines: [{ k: 'Valor', v: 'R$ 84,02' }, { k: 'Venceu em', v: '20 de agosto' }, { k: 'Forma', v: 'Pix' }], ok: 'Gerar Pix', action: 'late', status: 'open' }, source: 'Valor calculado pela Receita Federal' }));
    if (k === 'later') return this.think(['Um instante'], () => ai({ text: 'Tudo bem. Deixei o DAS de julho em Pendências e te lembro de novo na segunda.' }));
    if (k === 'lim_passar') return this.think(['Estou conferindo as regras'], () => ai({ text: 'Depende de quanto passa:\n\n• Até 20% acima (até R$ 97.200): você continua no MEI neste ano, paga um imposto extra sobre o que passou e, no ano seguinte, costuma ter que sair do MEI.\n• Mais de 20% acima: você sai do MEI já desde janeiro, e o imposto é recalculado.\n\nPor isso eu te aviso bem antes. Quer simular dezembro?', chips: [{ l: 'Simular dezembro', k: 'lim_sim' }], source: 'Fonte: Lei Complementar 123/2006' }));
    if (k === 'lim_sim') return this.think(['Um instante'], () => ai({ text: 'Quanto você espera faturar em dezembro?', chips: [{ l: 'R$ 3.000', k: 'lim_val' }, { l: 'R$ 8.000', k: 'lim_val' }, { l: 'R$ 15.000', k: 'lim_val' }] }));
    if (k === 'lim_val') { const v = this.num(label); const tot = s.billed + v; const p = tot / 810; return this.think(['Estou fazendo a conta'], () => ai({ text: tot <= 81000 ? 'Fechando dezembro com ' + brl(v) + ', você termina o ano com ' + brl(tot) + '. Sobram ' + brl(81000 - tot) + ' de folga. Tudo certo.' : 'Com ' + brl(v) + ' em dezembro, você chegaria a ' + brl(tot) + ', ' + brl(tot - 81000) + ' acima do limite. ' + (tot <= 97200 ? 'Ainda dentro da faixa de 20%, mas vale a gente conversar antes.' : 'Isso passa de 20% acima do limite. Vale a gente conversar antes de fechar essas vendas.'), bar: { w: Math.min(100, p) + '%', l: Math.round(p) + '% do limite', r: 'R$ 81.000' } })); }
    if (k === 'reg_iss') return this.reply('iss');
    if (k === 'reg_lic') return this.think(['Estou preparando o pedido'], () => ai({ text: 'Preparei o pedido da licença de funcionamento com os dados do seu MEI. Confere?', card: { type: 'confirm', title: 'Pedido de licença de funcionamento', lines: [{ k: 'Atividade', v: 'Cabeleireira' }, { k: 'Onde', v: 'Madureira, Rio de Janeiro' }, { k: 'Taxa', v: 'Aparece no Carioca Digital antes de pagar' }], ok: 'Preparar pedido', action: 'lic', status: 'open' }, source: 'Fonte: Prefeitura do Rio, Carioca Digital' }));
    if (k === 'reg_cert') return this.think(['Um instante'], () => ai({ text: 'A certidão mostra se existe algum débito seu com a Prefeitura. Posso pedir agora?', card: { type: 'confirm', title: 'Certidão de débitos municipais', lines: [{ k: 'Para', v: 'Juliana Alves · MEI' }, { k: 'Órgão', v: 'Prefeitura do Rio' }], ok: 'Pedir certidão', action: 'cert', status: 'open' } }));
    if (k === 'lic_send') return this.think(['Um instante'], () => ai({ text: 'O envio final é feito por você no Carioca Digital, com o seu gov.br. Eu te levo até lá com tudo preenchido.', card: { type: 'handoff', title: 'Enviar no Carioca Digital', sub: 'Você sai do Emprio e confirma o pedido no site da Prefeitura.', site: 'Carioca Digital', ok: 'Abrir Carioca Digital', status: 'open', action: 'lic_portal' } }));
    if (k === 'lic_sent') { this.setState({ lic: 'sent' }); return this.think(['Estou anotando'], () => ai({ text: 'Anotado! Vou acompanhar o andamento e te aviso quando a Prefeitura responder. Você também vê isso em Serviços no Rio.' })); }
    if (k === 'formal_ativ') return this.think(['Estou conferindo se ' + label.toLowerCase() + ' pode ser MEI'], () => ai({ text: 'Boa notícia: ' + label.toLowerCase() + ' costuma poder ser MEI. Pelas regras, você pode faturar até R$ 81.000 por ano, não pode ter sócio e paga um valor fixo por mês, perto de R$ 80.\n\nO caminho tem 4 passos:', card: { type: 'steps', title: 'Abrir seu MEI', items: [{ t: 'Conferir se o trabalho pode ser MEI', s: 'Feito, pode', st: 'done' }, { t: 'Entrar com o gov.br', s: 'Você faz, é rapidinho', st: 'you' }, { t: 'Preencher o cadastro', s: 'Eu deixo tudo pronto', st: 'todo' }, { t: 'Confirmar e receber o CNPJ', s: 'Você confirma no portal', st: 'you' }] }, chips: [{ l: 'Começar agora', k: 'formal_go' }, { l: 'Quanto vou pagar por mês?', k: 'formal_custo' }], source: 'Fonte: Portal do Empreendedor' }));
    if (k === 'formal_custo') return this.think(['Estou conferindo os valores'], () => ai({ text: 'O DAS do MEI é um valor fixo por mês e muda quando o salário mínimo muda. Nele vão a Previdência (INSS) e, se for o caso, ICMS ou ISS. Para serviços, costuma ficar perto de R$ 80. O valor exato aparece na sua guia, e eu te aviso antes de vencer.', chips: [{ l: 'Começar agora', k: 'formal_go' }] }));
    if (k === 'formal_go') return this.think(['Estou preparando seus dados'], () => ai({ text: 'A abertura é feita no Portal do Empreendedor, com a sua conta gov.br. Eu não consigo abrir o MEI por você, mas deixo um resumo pronto para você preencher sem dúvida.', card: { type: 'handoff', title: 'Abrir no Portal do Empreendedor', sub: 'Você sai do Emprio, entra com o gov.br e confirma o cadastro.', site: 'Portal do Empreendedor', ok: 'Abrir o portal', status: 'open', action: 'formal_portal' } }));
    if (k === 'formal_cnpj') return this.think(['Um instante'], () => ai({ text: 'Assim que você confirma o cadastro no portal, o CNPJ aparece na hora, junto com o certificado em PDF. Me manda o certificado aqui que eu guardo em Documentos e passo a te avisar de cada vencimento.' }));
    this.think(['Um instante'], () => ai({ text: 'Certo!' }));
  }
  act(m, ok) {
    const a = m.card.action; const d = m.card.data || {};
    if (!ok) { this.patchCard(m.id, { status: 'cancelled' }); return this.think(['Um instante'], () => this.push({ role: 'ai', text: 'Tudo bem, não fiz nada. Quando quiser, é só pedir.' })); }
    this.patchCard(m.id, { status: 'done' });
    if (a === 'das') this.think(['Estou gerando seu Pix'], () => { this.setState({ das: 'pix' }); this.push({ role: 'ai', text: 'Pronto! Copie o código e pague no app do seu banco. Assim que o pagamento cair, eu marco o DAS como pago.', card: { type: 'pix' } }); });
    if (a === 'late') this.think(['Estou gerando seu Pix'], () => { this.setState({ late: 'pix' }); this.push({ role: 'ai', text: 'Pronto! Esse Pix já vem com os juros até hoje. Pague no app do seu banco e eu te aviso quando a Receita confirmar.', card: { type: 'pix' } }); });
    if (a === 'nota') this.think(['Estou emitindo sua nota na Prefeitura'], () => { const s = this.state; const n = s.nextNota; this.setState({ nextNota: n + 1, billed: s.billed + d.val, monthIn: s.monthIn + d.val, docs: [{ id: 'd' + n, name: 'Nota fiscal nº ' + n, sub: d.cli + ' · hoje · ' + this.brl(d.val) }].concat(s.docs) }); this.push({ role: 'ai', text: 'Nota emitida! Já somei no seu faturamento. Quer mandar para o cliente?', card: { type: 'doc', name: 'Nota fiscal nº ' + n, sub: this.brl(d.val) + ' · hoje' }, chips: [{ l: 'Emitir outra nota', k: 'nota_new' }, { l: 'Ver minhas notas', k: 'go_notas' }] }); });
    if (a === 'iss' || a === 'iss2') this.sendIss(a === 'iss2');
    if (a === 'gov_late') this.think(['Voltando do gov.br'], () => { this.setState({ gov: true }); this.lateResult(); });
    if (a === 'gov_regul') this.think(['Voltando do gov.br'], () => { this.setState({ gov: true }); this.regulResult(); });
    if (a === 'lic') this.think(['Estou preenchendo o pedido'], () => { const s = this.state; this.setState({ lic: 'draft', docs: [{ id: 'dlic', name: 'Pedido de licença de funcionamento', sub: 'Rascunho · hoje' }].concat(s.docs) }); this.push({ role: 'ai', text: 'Rascunho pronto e guardado em Documentos. Ainda não foi enviado: o envio é com você, no Carioca Digital.', card: { type: 'doc', name: 'Pedido de licença de funcionamento', sub: 'Rascunho · hoje' }, chips: [{ l: 'Como envio?', k: 'lic_send' }] }); });
    if (a === 'lic_portal') this.think(['Voltando do Carioca Digital'], () => this.push({ role: 'ai', text: 'Quando você enviar por lá, me avisa que eu acompanho o andamento e te lembro dos prazos.', chips: [{ l: 'Já enviei', k: 'lic_sent' }] }));
    if (a === 'cert') this.think(['Estou pedindo na Prefeitura'], () => { const s = this.state; this.setState({ docs: [{ id: 'dcert', name: 'Certidão de débitos municipais', sub: 'Pedida hoje' }].concat(s.docs) }); this.push({ role: 'ai', text: 'Pedido feito. Assim que a Prefeitura liberar a certidão, eu guardo em Documentos e te aviso.', card: { type: 'doc', name: 'Certidão de débitos municipais', sub: 'Pedida hoje' } }); });
    if (a === 'formal_portal') this.think(['Voltando do portal'], () => { const s = this.state; this.setState({ docs: [{ id: 'dform', name: 'Dados para abrir o MEI', sub: 'Resumo · hoje' }].concat(s.docs) }); this.push({ role: 'ai', text: 'Deixei um resumo com tudo que o portal vai pedir. Está em Documentos, para consultar na hora de preencher.', card: { type: 'doc', name: 'Dados para abrir o MEI', sub: 'Resumo · hoje' }, chips: [{ l: 'Quando recebo meu CNPJ?', k: 'formal_cnpj' }] }); });
  }
  sendIss(retry) {
    this.think(['Estou enviando seu pedido para a Prefeitura'], () => {
      if (!retry) return this.push({ role: 'ai', text: 'O site da Prefeitura não respondeu agora. Seu pedido está salvo, nada se perdeu.', card: { type: 'error', text: 'Não consegui enviar. Isso acontece quando o site da Prefeitura está fora do ar.', retry: true } });
      const s = this.state;
      this.setState({ iss: 'sent', docs: [{ id: 'piss', name: 'Pedido de cancelamento de cobrança', sub: 'Enviado hoje · nº 2026/0048213' }].concat(s.docs) });
      this.push({ role: 'ai', text: 'Enviado! O número do seu pedido é 2026/0048213. Vou acompanhar e te aviso pelo WhatsApp quando a Prefeitura responder. Enquanto isso, você não precisa pagar essa cobrança.', card: { type: 'doc', name: 'Pedido de cancelamento', sub: 'nº 2026/0048213 · hoje' } });
    });
  }
  avisos() {
    const s = this.state; const pct = Math.round(s.billed / 810);
    const L = [
      { id: 'a1', t: 'Carta da Prefeitura', s: s.iss === 'sent' ? 'Pedido de cancelamento enviado. Aguardando a resposta.' : 'Cobrança de R$ 412,80. Já olhei: dá para contestar.', when: 'há 2 dias', label: s.iss === 'sent' ? '' : 'Entender', ask: 'Recebi essa carta da Prefeitura. O que é isso?', attach: 'carta_prefeitura.jpg', unread: true },
      { id: 'a2', t: 'DAS de novembro', s: s.das === 'paid' ? 'Pago. Obrigada!' : s.das === 'pix' ? 'Pix gerado, esperando o pagamento cair.' : 'Vence dia 20 de dezembro. Aviso de novo no dia 17.', when: 'hoje', label: s.das === 'open' ? 'Pagar' : '', ask: 'Quero pagar meu DAS', unread: true },
      { id: 'a3', t: pct + '% do limite do MEI usado', s: 'Faturado em 2026: ' + this.brl(s.billed) + '. Eu aviso antes de chegar perto.', when: 'esta semana', label: 'Ver', go: 'dinheiro', unread: true },
      { id: 'a4', t: 'Salão Estilo pagou a nota 137', s: 'Entrou R$ 450,00 em novembro.', when: 'ontem', label: '', unread: false }
    ];
    return L;
  }
  renderVals() {
    const s = this.state; const brl = (n) => this.brl(n);
    const mobile = !!this.props.mobile || s.narrow;
    const I = {
      pend: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
      cal: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2',
      docs: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4M9 13h6M9 17h4',
      money: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
      bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
      nota: 'M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2-3 2ZM8 8h8M8 12h8M8 16h5',
      das: 'M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 10h20M6 15h4',
      pin: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
      help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
      check: 'M20 6 9 17l-5-5', x: 'M18 6 6 18M6 6l12 12'
    };
    const av = this.avisos(); const unread = av.filter((a) => a.unread && !s.read[a.id]).length;
    const openCount = (s.das === 'open' ? 1 : 0) + (s.iss === 'open' ? 1 : 0) + (s.late === 'open' ? 1 : 0);
    const N = [['pendencias', 'Pendências', I.pend, openCount], ['avisos', 'Avisos', I.bell, unread], ['calendario', 'Calendário', I.cal, 0], ['notas', 'Notas fiscais', I.nota, 0], ['das', 'DAS', I.das, 0], ['dinheiro', 'Dinheiro', I.money, 0], ['documentos', 'Documentos', I.docs, 0], ['servicos', 'Serviços no Rio', I.pin, 0], ['ajuda', 'Ajuda', I.help, 0]];
    const nav = N.map((n) => ({
      label: n[1], icon: n[2], cur: s.view === n[0] ? 'page' : 'false', bg: s.view === n[0] ? '#ECEAE5' : 'transparent', fw: s.view === n[0] ? 600 : 400,
      hasCount: n[3] > 0, count: n[3], go: () => this.go(n[0]) }));
    const history = s.convs.slice(0, 6).map((c) => ({ title: c.title, cur: s.view === 'chat' && s.cur === c.id ? 'page' : 'false', bg: s.view === 'chat' && s.cur === c.id ? '#ECEAE5' : 'transparent', open: () => this.setState({ cur: c.id, view: 'chat', drawer: false }) }));
    const conv = this.conv(); const raw = conv ? conv.msgs : [];
    const msgs = raw.map((m) => {
      const c = m.card || {}; const st = c.status;
      const dotOf = { late: '#B42318', ok: '#157347', done: '#157347', you: '#E4572E', wait: '#C9A227', todo: '#CFCBC2' };
      const symOf = { done: '✓', you: '!', wait: '…', todo: '' };
      return {
        isUser: m.role === 'user', isAi: m.role === 'ai', text: m.text, hasAttach: !!m.attach, attach: m.attach,
        hasBar: !!m.bar, barW: m.bar ? m.bar.w : '0%', barL: m.bar ? m.bar.l : '', barR: m.bar ? m.bar.r : '',
        hasConfirm: c.type === 'confirm', cTitle: c.title, cLines: c.lines || [], cOk: c.ok, cOpen: st === 'open', cClosed: c.type === 'confirm' && st !== 'open',
        cStatus: st === 'done' ? 'Confirmado por você' : 'Cancelado', cStatusFg: st === 'done' ? '#157347' : '#6B6963', cStatusIcon: st === 'done' ? I.check : I.x,
        ok: () => this.act(m, true), no: () => this.act(m, false),
        hasHandoff: c.type === 'handoff', hSub: c.sub, hSite: c.site, hClosed: c.type === 'handoff' && st !== 'open', hStatus: st === 'done' ? 'Feito por você, de volta ao Emprio' : 'Cancelado',
        hasList: c.type === 'list', listTitle: c.title, listItems: (c.items || []).map((i) => ({ t: i.t, s: i.s, v: i.v, dot: dotOf[i.st] || '#CFCBC2', fg: i.st === 'late' ? '#B42318' : i.st === 'ok' ? '#157347' : '#161616' })),
        hasSteps: c.type === 'steps', stepItems: c.type === 'steps' ? (c.items || []).map((i) => ({ t: i.t, s: i.s, bg: i.st === 'done' ? '#157347' : i.st === 'you' ? '#E4572E' : i.st === 'wait' ? '#C9A227' : '#FFFFFF', bd: i.st === 'todo' ? '#CFCBC2' : 'transparent', fg: '#FFFFFF', sym: symOf[i.st] || '', tag: i.st === 'you' ? 'Com você' : i.st === 'wait' ? 'Aguardando' : '', hasTag: i.st === 'you' || i.st === 'wait' })) : [],
        hasDoc: c.type === 'doc', docName: c.name, docSub: c.sub, share: () => this.say('Pronto para enviar no WhatsApp'),
        hasPix: c.type === 'pix', copyPix: () => this.copy('00020126580014BR.GOV.BCB.PIX', 'Código Pix copiado'),
        hasError: c.type === 'error', errText: c.text, canRetry: c.type === 'error' && !c.used,
        retry: () => { this.patchCard(m.id, { used: true }); this.sendIss(true); },
        hasChips: !!(m.chips && m.chips.length), chips: (m.chips || []).map((x) => { const o = typeof x === 'string' ? { l: x, k: '' } : x; return { label: o.l, run: () => this.chip(o.l, o.k) }; }),
        hasSource: !!m.source, source: m.source
      };
    });
    const suggestions = [
      { title: 'Emitir uma nota fiscal', sub: 'Para um cliente que já atendi', run: () => this.ask('Quero emitir uma nota fiscal') },
      { title: 'Recebi uma cobrança', sub: 'Mandar foto da carta da Prefeitura', run: () => this.ask('Recebi essa carta da Prefeitura. O que é isso?', 'carta_prefeitura.jpg') },
      { title: 'Estou com algo atrasado?', sub: 'Eu confiro seus pagamentos', run: () => this.ask('Será que estou com algo atrasado?') },
      { title: 'Quanto já faturei?', sub: 'E quanto ainda posso faturar', run: () => this.ask('Quanto já faturei este ano?') },
      { title: 'Regularizar na Prefeitura', sub: 'Licenças, certidões e cobranças', run: () => this.ask('Quero regularizar minha situação na Prefeitura') },
      { title: 'Abrir um MEI', sub: 'Para quem ainda trabalha sem CNPJ', run: () => this.ask('Quero abrir um MEI') }
    ];
    /* pendências */
    const pendOpen = [];
    if (s.das === 'open') pendOpen.push({ title: 'DAS de novembro', sub: 'R$ 80,90 · vence em 20 de dezembro', dot: '#E4572E', hasAct: true, actLabel: 'Pagar', act: () => this.ask('Quero pagar meu DAS') });
    if (s.late === 'open') pendOpen.push({ title: 'DAS de julho em atraso', sub: 'R$ 84,02 com juros. Quanto antes, menos juros.', dot: '#B42318', hasAct: true, actLabel: 'Resolver', act: () => this.ask('Quero resolver o DAS atrasado') });
    if (s.iss === 'open') pendOpen.push({ title: 'Cobrança da Prefeitura', sub: 'R$ 412,80 de um imposto que você já paga. Dá para cancelar.', dot: '#E4572E', hasAct: true, actLabel: 'Resolver', act: () => this.ask('Recebi essa carta da Prefeitura. O que é isso?', 'carta_prefeitura.jpg') });
    const pendWait = [];
    if (s.das === 'pix') pendWait.push({ title: 'DAS de novembro', sub: 'Pix gerado. Esperando o pagamento cair.', dot: '#C9A227', hasAct: false });
    if (s.late === 'pix') pendWait.push({ title: 'DAS de julho', sub: 'Pix gerado. Esperando o pagamento cair.', dot: '#C9A227', hasAct: false });
    if (s.iss === 'sent') pendWait.push({ title: 'Cobrança da Prefeitura', sub: 'Pedido de cancelamento enviado. Esperando resposta.', dot: '#C9A227', hasAct: false });
    if (s.lic === 'draft') pendWait.push({ title: 'Licença de funcionamento', sub: 'Rascunho pronto. Falta você enviar no Carioca Digital.', dot: '#E4572E', hasAct: false });
    if (s.lic === 'sent') pendWait.push({ title: 'Licença de funcionamento', sub: 'Pedido enviado. Esperando a Prefeitura.', dot: '#C9A227', hasAct: false });
    pendWait.push({ title: 'Declaração anual do MEI', sub: 'Prazo em 31 de maio de 2027. Eu te lembro em abril.', dot: '#CFCBC2', hasAct: false });
    const ok = [{ title: 'DAS de outubro', sub: 'Pago em 18 de novembro', dot: '#157347', hasAct: false }, { title: 'Cadastro do MEI', sub: 'Ativo e sem pendências na Receita', dot: '#157347', hasAct: false }];
    if (s.das === 'paid') ok.unshift({ title: 'DAS de novembro', sub: 'Pago hoje', dot: '#157347', hasAct: false });
    if (s.late === 'paid') ok.unshift({ title: 'DAS de julho', sub: 'Pago hoje', dot: '#157347', hasAct: false });
    const pendGroups = [];
    if (pendOpen.length) pendGroups.push({ label: 'Precisa de você', items: pendOpen });
    pendGroups.push({ label: 'Acompanhando', items: pendWait });
    pendGroups.push({ label: 'Em dia', items: ok });
    /* calendário */
    const ev = { 5: [{ t: 'Salão Estilo paga a nota 137', s: 'R$ 450,00' }], 17: [{ t: 'Lembrete do DAS', s: 'Aviso no WhatsApp, 3 dias antes' }], 20: [{ t: 'DAS de novembro vence', s: 'R$ 80,90' }], 30: [{ t: 'Fechar o mês', s: 'Anotar entradas e gastos de dezembro' }] };
    const days = [];
    for (let i = 0; i < 35; i++) {
      const n = i - 1; const blank = n < 1 || n > 31; const sel = !blank && n === s.calDay; const has = !blank && !!ev[n];
      days.push({ n: blank ? '' : n, blank: blank, sel: sel ? 'true' : 'false', aria: blank ? 'vazio' : n + ' de dezembro' + (has ? ', com compromisso' : ''),
        bg: sel ? '#161616' : 'transparent', fg: sel ? '#FFFFFF' : '#161616', fw: sel ? 600 : 400, op: blank ? 0 : 1,
        dot: has ? (sel ? '#FFFFFF' : '#E4572E') : 'transparent', pick: () => !blank && this.setState({ calDay: n }) });
    }
    const calItems = (ev[s.calDay] || []).map((e) => ({ d: s.calDay, t: e.t, s: e.s }));
    /* config */
    const T = [['wpp', 'Lembretes pelo WhatsApp', 'Receba avisos de vencimento onde você já conversa.'], ['antes', 'Avisar 3 dias antes', 'Tempo para pagar sem correria.'], ['grande', 'Texto maior', 'Deixa tudo mais fácil de ler.'], ['semanal', 'Resumo da semana', 'Toda segunda, quanto entrou e o que vem por aí.']];
    const toggles = T.map((t) => { const on = !!s.set[t[0]]; return { t: t[1], s: t[2], on: on ? 'true' : 'false', bg: on ? '#161616' : '#D6D3CC', jc: on ? 'flex-end' : 'flex-start', flip: () => this.setState({ set: Object.assign({}, s.set, { [t[0]]: !on }) }) }; });
    const pages = {
      pendencias: ['Pendências', 'O que precisa da sua atenção, em ordem de urgência.'], calendario: ['Calendário', 'Vencimentos e lembretes. Eu aviso antes de cada um.'],
      documentos: ['Documentos', 'Notas, comprovantes e pedidos, guardados num só lugar.'], dinheiro: ['Dinheiro', 'Quanto entrou, quanto saiu e quanto ainda cabe no MEI.'],
      perfil: ['Perfil', 'Seus dados e os da sua empresa. Eu uso para preencher tudo por você.'], config: ['Configurações', 'Como e quando o Emprio fala com você.'],
      notas: ['Notas fiscais', 'Todas as notas que você emitiu. Para emitir uma nova, é só pedir.'], das: ['DAS', 'O pagamento mensal do MEI, acompanhado até cair.'],
      avisos: ['Avisos', 'Cartas, vencimentos e novidades que chegaram para você.'], servicos: ['Serviços no Rio', 'O que a Prefeitura oferece e o que eu posso fazer por você.'],
      ajuda: ['Ajuda', 'Respostas rápidas. Se não achar, é só conversar comigo.'], conversas: ['Conversas', 'Tudo o que já conversamos. Busque ou apague o que não precisa mais.']
    };
    const pg = pages[s.view] || ['', ''];
    const m = s.modal;
    /* notas */
    const notas = s.docs.filter((d) => /^Nota fiscal/.test(d.name)).map((d) => ({ name: d.name, sub: d.sub, open: () => this.say(d.name + ' baixada') }));
    /* das */
    const dasInfo = s.das === 'open' ? { lab: 'Em aberto', fg: '#B93D16', bg: '#FDEEE7', sub: 'R$ 80,90 · vence em 20 de dezembro' } : s.das === 'pix' ? { lab: 'Aguardando pagamento', fg: '#8A6D00', bg: '#FBF3D6', sub: 'Pix gerado · R$ 80,90 · vence em 20 de dezembro' } : { lab: 'Pago', fg: '#157347', bg: '#E6F4EC', sub: 'R$ 80,90 · pago hoje' };
    const stp = [{ t: 'Guia gerada', on: s.das !== 'open' }, { t: 'Pagamento feito', on: s.das === 'paid' }, { t: 'Confirmado pela Receita', on: s.das === 'paid' }].map((x) => ({ t: x.t, bg: x.on ? '#157347' : '#FFFFFF', bd: x.on ? '#157347' : '#CFCBC2', fg: x.on ? '#161616' : '#6B6963', sym: x.on ? '✓' : '' }));
    const hist = [{ t: 'DAS de outubro', d: 'Pago em 18 de novembro', v: 'Pago', fg: '#157347' }, { t: 'DAS de setembro', d: 'Pago em 17 de outubro', v: 'Pago', fg: '#157347' }];
    if (s.late !== 'unknown') { hist.push({ t: 'DAS de agosto', d: 'Pago em 19 de setembro', v: 'Pago', fg: '#157347' }); hist.push({ t: 'DAS de julho', d: 'Venceu em 20 de agosto', v: s.late === 'open' ? 'Em atraso' : s.late === 'pix' ? 'Aguardando' : 'Pago', fg: s.late === 'open' ? '#B42318' : s.late === 'pix' ? '#8A6D00' : '#157347' }); }
    /* avisos */
    const avItems = av.map((a) => { const un = a.unread && !s.read[a.id]; return { t: a.t, s: a.s, when: a.when, dot: un ? '#E4572E' : 'transparent', fw: un ? 600 : 500, hasAct: !!a.label, label: a.label, act: () => { this.setState({ read: Object.assign({}, s.read, { [a.id]: true }) }); if (a.go) return this.go(a.go); this.ask(a.ask, a.attach); } }; });
    const rem = [{ t: 'DAS mensal', s: (s.set.wpp ? 'Pelo WhatsApp' : 'Só no app') + ', ' + (s.set.antes ? '3 dias antes' : 'no dia do vencimento') }, { t: 'Declaração anual', s: 'Aviso em abril, com 1 mês de folga' }, { t: 'Fechar o mês', s: s.set.semanal ? 'Resumo toda segunda' : 'Sem resumo semanal' }];
    /* serviços */
    const licLab = s.lic === 'none' ? ['Falta', '#B93D16', '#FDEEE7'] : s.lic === 'draft' ? ['Rascunho pronto', '#8A6D00', '#FBF3D6'] : ['Enviado', '#157347', '#E6F4EC'];
    const svc = [
      { t: 'Nota Carioca', s: 'Emitir notas fiscais de serviço para seus clientes.', lab: 'Pronto', fg: '#157347', bg: '#E6F4EC', btn: 'Emitir nota', run: () => this.ask('Quero emitir uma nota fiscal') },
      { t: 'Licença de funcionamento', s: 'Autorização da Prefeitura para atender clientes.', lab: licLab[0], fg: licLab[1], bg: licLab[2], btn: s.lic === 'none' ? 'Preparar pedido' : 'Ver andamento', run: () => this.ask('Quero tirar a licença de funcionamento') },
      { t: 'Licença sanitária', s: 'Costuma ser pedida a quem usa produtos químicos.', lab: 'Falta', fg: '#B93D16', bg: '#FDEEE7', btn: 'Saber mais', run: () => this.ask('Preciso de licença sanitária?') },
      { t: 'Certidão de débitos', s: 'Mostra se existe algum débito com a Prefeitura.', lab: 'Sob demanda', fg: '#4A4843', bg: '#F1F0EC', btn: 'Pedir certidão', run: () => this.ask('Quero uma certidão de débitos') },
      { t: 'Cobranças e cartas', s: 'Entender e contestar o que a Prefeitura mandou.', lab: s.iss === 'sent' ? 'Em análise' : 'Tem uma aberta', fg: s.iss === 'sent' ? '#8A6D00' : '#B93D16', bg: s.iss === 'sent' ? '#FBF3D6' : '#FDEEE7', btn: 'Abrir', run: () => this.ask('Recebi essa carta da Prefeitura. O que é isso?', 'carta_prefeitura.jpg') },
      { t: 'Mudança de endereço', s: 'Atualizar onde você atende, na Receita e na Prefeitura.', lab: 'Sob demanda', fg: '#4A4843', bg: '#F1F0EC', btn: 'Atualizar', run: () => this.ask('Mudei de endereço') }
    ];
    /* ajuda */
    const faq = [
      { q: 'O que é o DAS?', a: 'É o pagamento mensal do MEI, uma guia só com um valor fixo. Nele vão a Previdência (INSS) e, se for o caso, o imposto da Prefeitura ou do Estado.' },
      { q: 'Posso perder o MEI?', a: 'Pode acontecer se você passar do limite de R$ 81.000 por ano, abrir uma sociedade ou deixar de pagar o DAS por muito tempo. Eu te aviso antes de qualquer risco.' },
      { q: 'O Emprio vê minha senha do gov.br?', a: 'Não. Quando preciso consultar algo, você entra no site oficial e autoriza. Dá para retirar a autorização quando quiser.' },
      { q: 'O Emprio paga ou envia coisas sozinho?', a: 'Nunca. Todo pagamento, declaração e mudança de cadastro só acontece depois da sua confirmação.' },
      { q: 'E se eu errar alguma coisa?', a: 'Antes de enviar, eu mostro tudo para você conferir. Se algo der errado, o pedido fica salvo e a gente tenta de novo.' },
      { q: 'O Emprio é um órgão público?', a: 'Não. Somos um assistente independente que te ajuda a falar com a Receita e a Prefeitura.' }
    ];
    /* conversas */
    const q = (s.q || '').toLowerCase();
    const convList = s.convs.filter((c) => !q || c.title.toLowerCase().indexOf(q) >= 0).map((c) => { const last = c.msgs[c.msgs.length - 1]; return { title: c.title, sub: last ? String(last.text || (last.card && last.card.name) || '').slice(0, 70) : '', open: () => this.setState({ cur: c.id, view: 'chat' }), del: () => { this.setState({ convs: this.state.convs.filter((x) => x.id !== c.id), cur: this.state.cur === c.id ? null : this.state.cur }); this.say('Conversa apagada'); } }; });
    return {
      zoom: s.set.grande ? 1.12 : 1, isMobile: mobile,
      sb: mobile ? { pos: 'absolute', tf: s.drawer ? 'none' : 'translateX(-100%)', sh: s.drawer ? '0 0 40px rgba(22,22,22,.18)' : 'none' } : { pos: 'relative', tf: 'none', sh: 'none' },
      showBackdrop: mobile && s.drawer, openDrawer: () => this.setState({ drawer: true }), closeDrawer: () => this.setState({ drawer: false }),
      newChat: () => this.setState({ cur: null, view: 'chat', drawer: false, text: '' }),
      nav: nav, history: history, goPerfil: () => this.go('perfil'), goConfig: () => this.go('config'), goConvs: () => this.go('conversas'),
      perfilBg: s.view === 'perfil' ? '#ECEAE5' : 'transparent', configBg: s.view === 'config' ? '#ECEAE5' : 'transparent',
      topTitle: s.view === 'chat' ? (conv ? conv.title : 'emprio') : pg[0],
      isChat: s.view === 'chat', isPage: s.view !== 'chat', padTop: mobile ? '20px' : '40px', padTopPage: mobile ? '24px' : '56px',
      isEmpty: raw.length === 0 && !s.thinking, sugCols: mobile ? 1 : 2, suggestions: suggestions, askDas: () => this.ask('Quero pagar meu DAS'), showDasBanner: s.das === 'open',
      msgs: msgs, thinking: s.thinking, thinkText: s.thinkText + '…',
      d1: s.phase === 0 ? 1 : 0.3, d2: s.phase === 1 ? 1 : 0.3, d3: s.phase === 2 ? 1 : 0.3,
      text: s.text, onText: (e) => this.setState({ text: e.target.value }),
      onKey: (e) => { if (e.key === 'Enter') { e.preventDefault(); const t = (this.state.text || '').trim(); if (t) this.ask(t); } },
      send: () => { const t = (s.text || '').trim(); if (t) this.ask(t); },
      sendBg: (s.text || '').trim() ? '#161616' : '#CFCBC2',
      attachPhoto: () => this.ask('Recebi essa carta da Prefeitura. O que é isso?', 'carta_prefeitura.jpg'),
      voice: () => { this.say('Ouvindo… (simulação)'); this.later(() => this.ask('Quero pagar meu DAS'), 900); },
      pageTitle: pg[0], pageSub: pg[1],
      isPend: s.view === 'pendencias', pendGroups: pendGroups,
      isCal: s.view === 'calendario', weekdays: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], days: days, calItems: calItems, calEmpty: calItems.length === 0, calLabel: s.calDay + ' de dezembro', askReminder: () => this.ask('Me lembra dos vencimentos'),
      isDocs: s.view === 'documentos', docs: s.docs.map((d) => ({ name: d.name, sub: d.sub, open: () => this.say(d.name + ' baixado') })),
      isMoney: s.view === 'dinheiro', billedStr: brl(s.billed), billedPct: Math.min(100, s.billed / 810) + '%', leftStr: brl(Math.max(0, 81000 - s.billed)), inStr: brl(s.monthIn),
      moves: [{ t: 'Salão Estilo Madureira', d: '14 nov · nota 137', v: '+ R$ 450,00', fg: '#157347' }, { t: 'Tinturas e produtos', d: '10 nov · gasto', v: '− R$ 380,00', fg: '#161616' }, { t: 'Clientes particulares', d: '1 a 9 nov · Pix', v: '+ R$ 1.840,00', fg: '#157347' }, { t: 'Espaço Bela Rocha', d: '3 nov · nota 136', v: '+ R$ 620,00', fg: '#157347' }],
      askIncome: () => this.ask('Quero anotar uma entrada'), askExpense: () => this.ask('Quero anotar um gasto'), askLimit: () => this.ask('Quanto ainda posso faturar?'),
      isPerfil: s.view === 'perfil', profile: [{ k: 'Nome', v: 'Juliana Alves' }, { k: 'Celular', v: '(21) 99812-4410' }, { k: 'Cidade', v: 'Rio de Janeiro' }],
      company: [{ k: 'O que faço', v: 'Cabeleireira' }, { k: 'CNPJ', v: '34.182.758/0001-00' }, { k: 'MEI desde', v: 'Março de 2021' }, { k: 'Onde atendo', v: 'Madureira, Rio de Janeiro' }, { k: 'Situação na Receita', v: 'Ativo' }, { k: 'DAS mensal', v: 'R$ 80,90' }, { k: 'Licença de funcionamento', v: s.lic === 'none' ? 'Falta pedir' : s.lic === 'draft' ? 'Rascunho pronto' : 'Pedido enviado' }],
      askEdit: () => this.setState({ modal: { kind: 'edit', title: 'Alterar o cadastro do MEI?', body: 'Mudanças no cadastro ficam registradas na Receita Federal. Eu preparo tudo e te mostro antes. Só envio depois do seu ok.', ok: 'Continuar', okBg: '#161616' } }),
      isConfig: s.view === 'config', toggles: toggles, goHelp: () => this.go('ajuda'),
      askWipe: () => this.setState({ modal: { kind: 'wipe', title: 'Apagar todas as conversas?', body: 'Suas conversas somem deste aparelho e não dá para recuperar. Seus documentos e notas continuam guardados.', ok: 'Apagar', okBg: '#B42318' } }),
      isNotas: s.view === 'notas', notas: notas, notasEmpty: notas.length === 0, askNota: () => this.ask('Quero emitir uma nota fiscal'),
      isDas: s.view === 'das', dasLab: dasInfo.lab, dasFg: dasInfo.fg, dasBg: dasInfo.bg, dasSub: dasInfo.sub, dasSteps: stp,
      dasIsOpen: s.das === 'open', dasIsPix: s.das === 'pix', dasIsPaid: s.das === 'paid',
      payDas: () => this.ask('Quero pagar meu DAS'), copyDas: () => this.copy('00020126580014BR.GOV.BCB.PIX', 'Código Pix copiado'),
      paidDas: () => { const st = this.state; this.setState({ das: 'paid', docs: [{ id: 'dnov', name: 'Comprovante do DAS de novembro', sub: 'Pago hoje · R$ 80,90' }].concat(st.docs) }); this.say('Marquei como pago'); },
      seeProof: () => this.go('documentos'),
      lateUnknown: s.late === 'unknown', lateOpen: s.late === 'open', latePix: s.late === 'pix', checkLate: () => this.ask('Será que estou com algo atrasado?'), fixLate: () => this.ask('Quero resolver o DAS atrasado'), paidLate: () => { this.setState({ late: 'paid' }); this.say('Marquei como pago'); },
      hist: hist,
      isAvisos: s.view === 'avisos', avItems: avItems, avAllRead: unread === 0, markAll: () => { const r = {}; av.forEach((a) => { r[a.id] = true; }); this.setState({ read: r }); }, rem: rem, goConfigFromAvisos: () => this.go('config'),
      isServ: s.view === 'servicos', svc: svc.map((x) => ({ t: x.t, s: x.s, lab: x.lab, fg: x.fg, bg: x.bg, btn: x.btn, run: x.run })),
      isAjuda: s.view === 'ajuda', faq: faq, askHelp: () => this.setState({ cur: null, view: 'chat', text: '' }), person: () => this.setState({ modal: { kind: 'info', title: 'Falar com uma pessoa', body: 'Neste protótipo, o atendimento humano não está ligado. No produto, você falaria com a nossa equipe pelo WhatsApp, em horário comercial.', ok: 'Entendi', okBg: '#161616' } }),
      isConvs: s.view === 'conversas', q: s.q, onQ: (e) => this.setState({ q: e.target.value }), convList: convList, convEmpty: convList.length === 0, newFromList: () => this.setState({ cur: null, view: 'chat', text: '' }),
      hasModal: !!m, modal: m || { title: '', body: '', ok: '', okBg: '#161616' }, modalAlign: mobile ? 'flex-end' : 'center', modalPad: mobile ? '12px' : '24px',
      closeModal: () => this.setState({ modal: null }),
      modalOk: () => { const k = m && m.kind; this.setState({ modal: null }); if (k === 'wipe') { this.setState({ convs: [], cur: null }); this.say('Conversas apagadas'); } if (k === 'edit') this.ask('Quero alterar meu cadastro'); },
      hasToast: !!s.toast, toast: s.toast
    };
  }
}

export default class Assistant extends Logic {
  render() {
    return view(this.renderVals());
  }
}
