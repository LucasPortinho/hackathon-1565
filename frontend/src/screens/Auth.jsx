"use client";
// Gerado a partir do design (Auth.dc.html); a partir daqui é código do app, edite à vontade.
import React from "react";
import { DCLogic } from "../lib/dc-logic";

function view(v) {
  return (
    <>
<div style={{ "width": "100%", "maxWidth": "440px", "flex": "1", "minHeight": "0", "boxSizing": "border-box", "background": "#FFFFFF", "color": "#161616", "fontFamily": "'Geist',-apple-system,system-ui,sans-serif", "display": "flex", "flexDirection": "column", "padding": "0 24px 24px", "overflowY": "auto" }}><div style={{ "height": "56px", "display": "flex", "alignItems": "center", "flex": "none" }}>{v.showBack ? (<><button onClick={v.back} aria-label="Voltar" style={{ "width": "44px", "height": "44px", "marginLeft": "-12px", "border": "0", "background": "none", "borderRadius": "10px", "color": "#161616", "display": "flex", "alignItems": "center", "justifyContent": "center", "cursor": "pointer" }}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" />
</svg>
</button>
</>) : null}
</div>
<div style={{ "display": "flex", "alignItems": "center", "gap": "10px", "marginTop": "8px", "flex": "none" }}><svg viewBox="0 0 32 32" width="40" height="40" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#E4572E" />
<path d="M4.9 21.4C5.8 17.5 7.3 14.6 9.3 14.6C11.2 14.6 12.6 16.4 13.4 17.9L9.4 21.4Z" fill="#FFFFFF" />
<path d="M10.6 21.4C12 20.2 13.6 17.9 16.3 17.4C17.2 17.2 17.6 16.8 17.9 15.8C18.7 12.4 19.6 9.2 21.7 9.2C24.2 9.2 26.1 14.2 27 21.4Z" fill="#FFFFFF" />
<path d="M3.6 22.7H28.4" stroke="#FFFFFF" strokeWidth=".8" strokeLinecap="round" />
<path d="M9.9 14.5L20.6 9.5" stroke="#FFFFFF" strokeWidth=".45" strokeLinecap="round" />
<path d="M15.2 12.1V13.2" stroke="#FFFFFF" strokeWidth=".45" />
<rect x="14.05" y="13.25" width="2.3" height="1.85" rx=".55" fill="none" stroke="#FFFFFF" strokeWidth=".5" />
</svg>
<span style={{ "fontSize": "24px", "fontWeight": "600", "letterSpacing": "-0.035em" }}>{"emprio"}</span>
</div>
{v.isLogin ? (<><div style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "20px", "marginTop": "24px" }}><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "30px", "fontWeight": "600", "letterSpacing": "-0.035em", "lineHeight": "1.15" }}>{"Que bom te ver"}</h1>
<p style={{ "margin": "0", "fontSize": "16px", "lineHeight": "1.5", "color": "#4A4843" }}>{"Entre para continuar de onde parou."}</p>
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="em" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"E-mail ou celular"}</label>
<input id="em" type="text" value={v.email} onChange={v.onEmail} placeholder="voce@email.com ou (21) 90000-0000" autoComplete="username" style={{ "height": "52px", "border": `1px solid ${v.emBd}`, "borderRadius": "14px", "padding": "0 16px", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616", "outline": "none", "boxSizing": "border-box", "width": "100%" }} />
{v.emErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318" }}>{"Digite seu e-mail ou celular."}</span>
</>) : null}
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="pw" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"Senha"}</label>
<div style={{ "display": "flex", "alignItems": "center", "height": "52px", "border": `1px solid ${v.pwBd}`, "borderRadius": "14px", "padding": "0 6px 0 16px", "boxSizing": "border-box" }}><input id="pw" type={v.pwType} value={v.pw} onChange={v.onPw} placeholder="Pelo menos 6 caracteres" style={{ "flex": "1", "minWidth": "0", "height": "48px", "border": "0", "outline": "none", "background": "none", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616" }} />
<button onClick={v.toggleShow} aria-label={v.showLabel} style={{ "height": "40px", "padding": "0 12px", "border": "0", "background": "none", "borderRadius": "10px", "fontFamily": "inherit", "fontSize": "14px", "color": "#4A4843", "cursor": "pointer" }}>{v.showLabel}</button>
</div>
{v.pwErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318" }}>{v.pwMsg}</span>
</>) : null}
</div>
<div style={{ "display": "flex", "justifyContent": "flex-end", "marginTop": "-8px" }}><button onClick={v.goRecover} style={{ "height": "44px", "padding": "0 4px", "border": "0", "background": "none", "fontFamily": "inherit", "fontSize": "15px", "color": "#161616", "textDecoration": "underline", "textUnderlineOffset": "3px", "cursor": "pointer" }}>{"Esqueci minha senha"}</button>
</div>
{v.loginOk ? (<><a href="/app" style={{ "display": "flex", "alignItems": "center", "justifyContent": "center", "height": "52px", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontSize": "16px", "fontWeight": "500", "textDecoration": "none" }}>{"Continuar"}</a>
</>) : null}
{v.loginNotOk ? (<><button onClick={v.doLogin} style={{ "height": "52px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Entrar"}</button>
</>) : null}
<div style={{ "display": "flex", "alignItems": "center", "gap": "12px", "color": "#6B6963", "fontSize": "13px" }}><span style={{ "flex": "1", "height": "1px", "background": "#ECEAE5" }} />
{"ou"}<span style={{ "flex": "1", "height": "1px", "background": "#ECEAE5" }} />
</div>
<button onClick={v.gov} style={{ "height": "52px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "color": "#161616", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Continuar com gov.br"}</button>
<button onClick={v.goSms} style={{ "height": "52px", "border": "1px solid #DDDAD3", "borderRadius": "999px", "background": "#FFFFFF", "color": "#161616", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Entrar com código por SMS"}</button>
<span style={{ "flex": "1" }} />
<div style={{ "display": "flex", "alignItems": "center", "justifyContent": "center", "gap": "4px", "fontSize": "15px", "color": "#4A4843" }}>{"Ainda não tem conta?"}<button onClick={v.goSignup} style={{ "height": "44px", "padding": "0 4px", "border": "0", "background": "none", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "600", "color": "#161616", "cursor": "pointer", "textDecoration": "underline", "textUnderlineOffset": "3px" }}>{"Criar conta"}</button>
</div>
</div>
</>) : null}
{v.isSignup ? (<><div style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "20px", "marginTop": "24px" }}><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "30px", "fontWeight": "600", "letterSpacing": "-0.035em", "lineHeight": "1.15" }}>{"Crie sua conta"}</h1>
<p style={{ "margin": "0", "fontSize": "16px", "lineHeight": "1.5", "color": "#4A4843" }}>{"É grátis e leva um minuto."}</p>
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="nm" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"Seu nome"}</label>
<input id="nm" type="text" value={v.nome} onChange={v.onNome} placeholder="Como você quer ser chamada" autoComplete="name" style={{ "height": "52px", "border": `1px solid ${v.nmBd}`, "borderRadius": "14px", "padding": "0 16px", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616", "outline": "none", "boxSizing": "border-box", "width": "100%" }} />
{v.nmErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318" }}>{"Diga seu nome para eu te chamar direito."}</span>
</>) : null}
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="ce" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"Celular"}</label>
<input id="ce" type="tel" value={v.cel} onChange={v.onCel} placeholder="(21) 90000-0000" inputMode="tel" autoComplete="tel" style={{ "height": "52px", "border": `1px solid ${v.ceBd}`, "borderRadius": "14px", "padding": "0 16px", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616", "outline": "none", "boxSizing": "border-box", "width": "100%" }} />
{v.ceErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318" }}>{"Confira o número. Ele precisa ter DDD e 9 dígitos."}</span>
</>) : null}
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="pw2" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"Crie uma senha"}</label>
<div style={{ "display": "flex", "alignItems": "center", "height": "52px", "border": `1px solid ${v.pwBd}`, "borderRadius": "14px", "padding": "0 6px 0 16px", "boxSizing": "border-box" }}><input id="pw2" type={v.pwType} value={v.pw} onChange={v.onPw} placeholder="Pelo menos 6 caracteres" style={{ "flex": "1", "minWidth": "0", "height": "48px", "border": "0", "outline": "none", "background": "none", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616" }} />
<button onClick={v.toggleShow} aria-label={v.showLabel} style={{ "height": "40px", "padding": "0 12px", "border": "0", "background": "none", "borderRadius": "10px", "fontFamily": "inherit", "fontSize": "14px", "color": "#4A4843", "cursor": "pointer" }}>{v.showLabel}</button>
</div>
{v.pwErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318" }}>{v.pwMsg}</span>
</>) : null}
</div>
<label style={{ "display": "flex", "alignItems": "flex-start", "gap": "10px", "fontSize": "14px", "lineHeight": "1.45", "color": "#4A4843", "cursor": "pointer" }}><input type="checkbox" checked={v.aceite} onChange={v.flipAceite} style={{ "width": "22px", "height": "22px", "margin": "0", "flex": "none", "accentColor": "#161616" }} />
{"Li e aceito os Termos e a Privacidade. Nada é pago ou enviado sem a minha confirmação."}</label>
{v.aceiteErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318", "marginTop": "-10px" }}>{"Precisamos do seu aceite para continuar."}</span>
</>) : null}
<button onClick={v.doSignup} style={{ "height": "52px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Criar conta"}</button>
<span style={{ "flex": "1" }} />
<div style={{ "display": "flex", "alignItems": "center", "justifyContent": "center", "gap": "4px", "fontSize": "15px", "color": "#4A4843" }}>{"Já tem conta?"}<button onClick={v.goLogin} style={{ "height": "44px", "padding": "0 4px", "border": "0", "background": "none", "fontFamily": "inherit", "fontSize": "15px", "fontWeight": "600", "color": "#161616", "cursor": "pointer", "textDecoration": "underline", "textUnderlineOffset": "3px" }}>{"Entrar"}</button>
</div>
</div>
</>) : null}
{v.isRecover ? (<><div style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "20px", "marginTop": "24px" }}><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "30px", "fontWeight": "600", "letterSpacing": "-0.035em", "lineHeight": "1.15" }}>{"Recuperar acesso"}</h1>
<p style={{ "margin": "0", "fontSize": "16px", "lineHeight": "1.5", "color": "#4A4843" }}>{"Digite o e-mail ou celular da sua conta. Mandamos um link para criar uma senha nova."}</p>
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="rc" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"E-mail ou celular"}</label>
<input id="rc" type="text" value={v.email} onChange={v.onEmail} placeholder="voce@email.com ou (21) 90000-0000" style={{ "height": "52px", "border": `1px solid ${v.emBd}`, "borderRadius": "14px", "padding": "0 16px", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616", "outline": "none", "boxSizing": "border-box", "width": "100%" }} />
{v.emErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318" }}>{"Digite seu e-mail ou celular."}</span>
</>) : null}
</div>
<button onClick={v.doRecover} style={{ "height": "52px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Enviar link"}</button>
<button onClick={v.goLogin} style={{ "alignSelf": "center", "height": "44px", "padding": "0 12px", "border": "0", "background": "none", "fontFamily": "inherit", "fontSize": "15px", "color": "#161616", "textDecoration": "underline", "textUnderlineOffset": "3px", "cursor": "pointer" }}>{"Voltar para entrar"}</button>
</div>
</>) : null}
{v.isSent ? (<><div style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "20px", "marginTop": "24px" }}><div style={{ "width": "56px", "height": "56px", "borderRadius": "50%", "background": "#E6F4EC", "display": "flex", "alignItems": "center", "justifyContent": "center" }}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#157347" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2" />
<path d="m22 7-10 6L2 7" />
</svg>
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "30px", "fontWeight": "600", "letterSpacing": "-0.035em", "lineHeight": "1.15" }}>{"Link enviado"}</h1>
<p style={{ "margin": "0", "fontSize": "16px", "lineHeight": "1.5", "color": "#4A4843" }}>{"Mandamos para "}<b style={{ "fontWeight": "600" }}>{v.sentTo}</b>
{". Abra a mensagem e toque no link. Ele vale por 30 minutos."}</p>
</div>
<button onClick={v.goNew} style={{ "height": "52px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Abri o link"}</button>
<button onClick={v.resendRec} style={{ "alignSelf": "center", "height": "44px", "padding": "0 12px", "border": "0", "background": "none", "fontFamily": "inherit", "fontSize": "15px", "color": "#161616", "textDecoration": "underline", "textUnderlineOffset": "3px", "cursor": "pointer" }}>{v.resendLabel}</button>
<button onClick={v.goLogin} style={{ "alignSelf": "center", "height": "44px", "padding": "0 12px", "border": "0", "background": "none", "fontFamily": "inherit", "fontSize": "15px", "color": "#161616", "textDecoration": "underline", "textUnderlineOffset": "3px", "cursor": "pointer" }}>{"Voltar para entrar"}</button>
</div>
</>) : null}
{v.isNew ? (<><div style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "20px", "marginTop": "24px" }}><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "30px", "fontWeight": "600", "letterSpacing": "-0.035em", "lineHeight": "1.15" }}>{"Crie uma senha nova"}</h1>
<p style={{ "margin": "0", "fontSize": "16px", "lineHeight": "1.5", "color": "#4A4843" }}>{"Escolha uma que você consiga lembrar."}</p>
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="pw3" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"Senha nova"}</label>
<div style={{ "display": "flex", "alignItems": "center", "height": "52px", "border": `1px solid ${v.pwBd}`, "borderRadius": "14px", "padding": "0 6px 0 16px", "boxSizing": "border-box" }}><input id="pw3" type={v.pwType} value={v.pw} onChange={v.onPw} placeholder="Pelo menos 6 caracteres" style={{ "flex": "1", "minWidth": "0", "height": "48px", "border": "0", "outline": "none", "background": "none", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616" }} />
<button onClick={v.toggleShow} aria-label={v.showLabel} style={{ "height": "40px", "padding": "0 12px", "border": "0", "background": "none", "borderRadius": "10px", "fontFamily": "inherit", "fontSize": "14px", "color": "#4A4843", "cursor": "pointer" }}>{v.showLabel}</button>
</div>
{v.pwErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318" }}>{v.pwMsg}</span>
</>) : null}
</div>
<button onClick={v.doNew} style={{ "height": "52px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Salvar senha"}</button>
</div>
</>) : null}
{v.isDone ? (<><div style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "20px", "marginTop": "24px" }}><div style={{ "width": "56px", "height": "56px", "borderRadius": "50%", "background": "#E6F4EC", "display": "flex", "alignItems": "center", "justifyContent": "center" }}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#157347" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" />
</svg>
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "30px", "fontWeight": "600", "letterSpacing": "-0.035em", "lineHeight": "1.15" }}>{"Senha alterada"}</h1>
<p style={{ "margin": "0", "fontSize": "16px", "lineHeight": "1.5", "color": "#4A4843" }}>{"Tudo certo. Agora é só entrar com a senha nova."}</p>
</div>
<button onClick={v.goLogin} style={{ "height": "52px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Entrar"}</button>
</div>
</>) : null}
{v.isPhone ? (<><div style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "20px", "marginTop": "24px" }}><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "30px", "fontWeight": "600", "letterSpacing": "-0.035em", "lineHeight": "1.15" }}>{"Entre com seu celular"}</h1>
<p style={{ "margin": "0", "fontSize": "16px", "lineHeight": "1.5", "color": "#4A4843" }}>{"A gente manda um código por SMS. Sem senha para decorar."}</p>
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="ph" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"Número do celular"}</label>
<input id="ph" type="tel" value={v.cel} onChange={v.onCel} placeholder="(21) 90000-0000" inputMode="tel" style={{ "height": "52px", "border": `1px solid ${v.ceBd}`, "borderRadius": "14px", "padding": "0 16px", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616", "outline": "none", "boxSizing": "border-box", "width": "100%" }} />
{v.ceErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318" }}>{"Confira o número. Ele precisa ter DDD e 9 dígitos."}</span>
</>) : null}
</div>
<button onClick={v.sendCode} style={{ "height": "52px", "border": "0", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{v.sendLabel}</button>
<button onClick={v.goLogin} style={{ "alignSelf": "center", "height": "44px", "padding": "0 12px", "border": "0", "background": "none", "fontFamily": "inherit", "fontSize": "15px", "color": "#161616", "textDecoration": "underline", "textUnderlineOffset": "3px", "cursor": "pointer" }}>{"Entrar com senha"}</button>
</div>
</>) : null}
{v.isCode ? (<><div style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "20px", "marginTop": "24px" }}><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "30px", "fontWeight": "600", "letterSpacing": "-0.035em", "lineHeight": "1.15" }}>{"Digite o código"}</h1>
<p style={{ "margin": "0", "fontSize": "16px", "lineHeight": "1.5", "color": "#4A4843" }}>{"Mandamos 6 números por SMS para "}{v.phoneShow}{"."}</p>
</div>
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="code" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"Código"}</label>
<input id="code" value={v.code} onChange={v.onCode} inputMode="numeric" maxLength={6} placeholder="000000" style={{ "height": "56px", "border": `1px solid ${v.codeBd}`, "borderRadius": "14px", "padding": "0 16px", "fontFamily": "inherit", "fontSize": "26px", "letterSpacing": ".5em", "color": "#161616", "outline": "none" }} />
{v.codeErr ? (<><span style={{ "fontSize": "14px", "color": "#B42318" }}>{"Esse código não confere. Tente de novo."}</span>
</>) : null}
<span style={{ "fontSize": "13px", "color": "#6B6963" }}>{"Para testar, digite qualquer número de 6 dígitos. 000000 simula um erro."}</span>
</div>
{v.codeOk ? (<><a href={v.after} style={{ "display": "flex", "alignItems": "center", "justifyContent": "center", "height": "52px", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontSize": "16px", "fontWeight": "500", "textDecoration": "none" }}>{"Continuar"}</a>
</>) : null}
{v.codeNotOk ? (<><button onClick={v.check} style={{ "height": "52px", "border": "0", "borderRadius": "999px", "background": v.checkBg, "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Confirmar"}</button>
</>) : null}
<button onClick={v.resend} style={{ "alignSelf": "center", "height": "44px", "padding": "0 12px", "border": "0", "background": "none", "fontFamily": "inherit", "fontSize": "15px", "color": "#161616", "textDecoration": "underline", "textUnderlineOffset": "3px", "cursor": "pointer" }}>{v.resendCodeLabel}</button>
</div>
</>) : null}
<div style={{ "flex": "none", "marginTop": "12px" }}><p style={{ "margin": "0", "fontSize": "13px", "lineHeight": "1.5", "color": "#6B6963", "textAlign": "center" }}>{"Ao continuar, você aceita os "}<a href="/#confianca">{"Termos"}</a>
{" e a "}<a href="/#confianca">{"Privacidade"}</a>
{"."}</p>
</div>
</div>
    </>
  );
}

class Logic extends DCLogic {
  constructor(...a) { super(...a); this.state = { step: 'login', email: '', pw: '', show: false, nome: '', cel: '', aceite: true, emErr: false, pwErr: false, pwMsg: '', nmErr: false, ceErr: false, aceiteErr: false, loginOk: false, sending: false, code: '', codeErr: false, codeOk: false, resent: false, recSent: false, after: '/onboarding' }; }
  componentWillUnmount() { clearTimeout(this.t); }
  go(step, extra) { this.setState(Object.assign({ step: step, emErr: false, pwErr: false, nmErr: false, ceErr: false, aceiteErr: false, pw: '', pwMsg: '', show: false }, extra || {})); }
  digits() { return (this.state.cel || '').replace(/\D/g, ''); }
  renderVals() {
    const s = this.state; const d = this.digits();
    const fmt = d.length >= 11 ? '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7, 11) : s.cel;
    const bd = (e) => e ? '#B42318' : '#DDDAD3';
    const sentTo = s.email || 'seu e-mail';
    return {
      isLogin: s.step === 'login', isSignup: s.step === 'signup', isRecover: s.step === 'recover', isSent: s.step === 'sent', isNew: s.step === 'new', isDone: s.step === 'done', isPhone: s.step === 'phone', isCode: s.step === 'code',
      showBack: s.step === 'phone' || s.step === 'code' || s.step === 'signup' || s.step === 'recover',
      back: () => this.go(s.step === 'code' ? (s.after === '/onboarding' ? 'signup' : 'phone') : 'login'),
      email: s.email, onEmail: (e) => this.setState({ email: e.target.value, emErr: false }), emErr: s.emErr, emBd: bd(s.emErr),
      pw: s.pw, onPw: (e) => this.setState({ pw: e.target.value, pwErr: false, loginOk: false }), pwErr: s.pwErr, pwMsg: s.pwMsg, pwBd: bd(s.pwErr), bdOk: '#DDDAD3',
      show: s.show, pwType: s.show ? 'text' : 'password', showLabel: s.show ? 'Ocultar' : 'Mostrar', toggleShow: () => this.setState({ show: !s.show }),
      nome: s.nome, onNome: (e) => this.setState({ nome: e.target.value, nmErr: false }), nmErr: s.nmErr, nmBd: bd(s.nmErr),
      cel: s.cel, onCel: (e) => this.setState({ cel: e.target.value, ceErr: false }), ceErr: s.ceErr, ceBd: bd(s.ceErr),
      aceite: s.aceite, flipAceite: () => this.setState({ aceite: !s.aceite, aceiteErr: false }), aceiteErr: s.aceiteErr,
      loginOk: s.loginOk, loginNotOk: !s.loginOk,
      doLogin: () => { if (!(s.email || '').trim()) return this.setState({ emErr: true }); if (s.pw.length < 6) return this.setState({ pwErr: true, pwMsg: 'A senha precisa ter pelo menos 6 caracteres.' }); if (s.pw === 'errada') return this.setState({ pwErr: true, pwMsg: 'E-mail ou senha não conferem. Tente de novo ou recupere o acesso.' }); this.setState({ loginOk: true }); },
      goSignup: () => this.go('signup'), goLogin: () => this.go('login'), goRecover: () => this.go('recover'), goSms: () => this.go('phone', { after: '/app' }),
      gov: () => this.go('code', { cel: '21998124410', after: '/app' }),
      doSignup: () => { if (!(s.nome || '').trim()) return this.setState({ nmErr: true }); if (d.length !== 11) return this.setState({ ceErr: true }); if (s.pw.length < 6) return this.setState({ pwErr: true, pwMsg: 'A senha precisa ter pelo menos 6 caracteres.' }); if (!s.aceite) return this.setState({ aceiteErr: true }); this.go('code', { after: '/onboarding' }); },
      doRecover: () => { if (!(s.email || '').trim()) return this.setState({ emErr: true }); this.go('sent', { email: s.email }); },
      sentTo: sentTo, goNew: () => this.go('new'), resendLabel: s.recSent ? 'Link reenviado' : 'Não chegou? Reenviar', resendRec: () => this.setState({ recSent: true }),
      doNew: () => { if (s.pw.length < 6) return this.setState({ pwErr: true, pwMsg: 'A senha precisa ter pelo menos 6 caracteres.' }); this.go('done'); },
      sendLabel: s.sending ? 'Enviando código…' : 'Receber código por SMS',
      sendCode: () => { if (d.length !== 11) return this.setState({ ceErr: true }); this.setState({ sending: true }); this.t = setTimeout(() => this.setState({ sending: false, step: 'code' }), 900); },
      phoneShow: fmt || '(21) 99812-4410',
      code: s.code, onCode: (e) => this.setState({ code: e.target.value.replace(/\D/g, '').slice(0, 6), codeErr: false, codeOk: false }),
      codeErr: s.codeErr, codeBd: s.codeErr ? '#B42318' : (s.codeOk ? '#157347' : '#DDDAD3'), codeOk: s.codeOk, codeNotOk: !s.codeOk, checkBg: s.code.length === 6 ? '#161616' : '#CFCBC2', after: s.after,
      check: () => { if (s.code.length !== 6) return; if (s.code === '000000') return this.setState({ codeErr: true }); this.setState({ codeOk: true }); },
      resendCodeLabel: s.resent ? 'Código reenviado' : 'Não recebi o código', resend: () => this.setState({ resent: true })
    };
  }
}

export default class Auth extends Logic {
  render() {
    return view(this.renderVals());
  }
}
