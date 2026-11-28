"use client";
// Gerado a partir do design (Onboarding.dc.html); a partir daqui é código do app, edite à vontade.
import React from "react";
import { DCLogic } from "../lib/dc-logic";

function view(v) {
  return (
    <>
<div style={{ "width": "100%", "maxWidth": "440px", "flex": "1", "minHeight": "0", "boxSizing": "border-box", "background": "#FFFFFF", "color": "#161616", "fontFamily": "'Geist',-apple-system,system-ui,sans-serif", "display": "flex", "flexDirection": "column", "padding": "0 24px 28px", "overflowY": "auto" }}><div style={{ "height": "56px", "display": "flex", "alignItems": "center", "gap": "12px", "flex": "none" }}><button onClick={v.back} disabled={v.noBack} aria-label="Voltar" style={{ "width": "44px", "height": "44px", "marginLeft": "-12px", "border": "0", "background": "none", "borderRadius": "10px", "color": "#161616", "display": "flex", "alignItems": "center", "justifyContent": "center", "cursor": "pointer", "opacity": v.backOp }}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" />
</svg>
</button>
<div style={{ "flex": "1", "height": "4px", "borderRadius": "2px", "background": "#ECEAE5", "overflow": "hidden" }} role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={v.pctNum} aria-label="Progresso"><div style={{ "height": "100%", "width": v.pct, "background": "#161616", "borderRadius": "2px", "transition": "width .3s" }} />
</div>
<span style={{ "width": "32px" }} />
</div>
<div style={{ "flex": "1", "minHeight": "0", "display": "flex", "flexDirection": "column", "gap": "24px", "marginTop": "24px" }}>{v.s1 ? (<><img src="/img/2fb95c79173ad990c28a3c0e1ec29e3b.jpg" alt="" style={{ "display": "block", "width": "calc(100% + 48px)", "margin": "-24px -24px -8px", "height": "240px", "objectFit": "cover" }} />
</>) : null}
<div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><h1 style={{ "margin": "0", "fontSize": "28px", "fontWeight": "600", "letterSpacing": "-0.035em", "lineHeight": "1.15" }}>{v.title}</h1>
<p style={{ "margin": "0", "fontSize": "16px", "lineHeight": "1.5", "color": "#4A4843" }}>{v.sub}</p>
</div>
{v.s1 ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="nome" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"Seu nome"}</label>
<input id="nome" value={v.nome} onChange={v.onNome} placeholder="Como você gosta de ser chamada" style={{ "height": "52px", "border": "1px solid #DDDAD3", "borderRadius": "14px", "padding": "0 16px", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616", "outline": "none" }} />
</div>
</>) : null}
{v.s2 ? (<><div style={{ "display": "flex", "flexWrap": "wrap", "gap": "8px" }}>{(v.jobs || []).map((j, j_i) => (<React.Fragment key={j_i}><button onClick={j.pick} aria-pressed={j.on} style={{ "height": "44px", "padding": "0 16px", "border": `1px solid ${j.bd}`, "borderRadius": "999px", "background": j.bg, "color": j.fg, "fontFamily": "inherit", "fontSize": "15px", "cursor": "pointer" }}>{j.label}</button>
</React.Fragment>))}
</div>
</>) : null}
{v.s3 ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "10px" }}>{(v.meiOpts || []).map((o, o_i) => (<React.Fragment key={o_i}><button onClick={o.pick} aria-pressed={o.on} style={{ "display": "flex", "alignItems": "center", "gap": "14px", "textAlign": "left", "minHeight": "64px", "padding": "12px 16px", "border": `1px solid ${o.bd}`, "borderRadius": "16px", "background": "#FFFFFF", "fontFamily": "inherit", "cursor": "pointer" }}><span style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "16px", "fontWeight": "500", "color": "#161616" }}>{o.t}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963" }}>{o.s}</span>
</span>
<span style={{ "width": "22px", "height": "22px", "borderRadius": "50%", "border": o.ring, "boxSizing": "border-box", "flex": "none" }} />
</button>
</React.Fragment>))}
</div>
</>) : null}
{v.s4 ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "16px" }}>{v.hasMei ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "16px" }}><div style={{ "display": "flex", "flexDirection": "column", "gap": "8px" }}><label htmlFor="cnpj" style={{ "fontSize": "14px", "fontWeight": "500" }}>{"CNPJ do seu MEI"}</label>
<input id="cnpj" value={v.cnpj} onChange={v.onCnpj} inputMode="numeric" placeholder="00.000.000/0001-00" style={{ "height": "52px", "border": "1px solid #DDDAD3", "borderRadius": "14px", "padding": "0 16px", "fontFamily": "inherit", "fontSize": "17px", "color": "#161616", "outline": "none" }} />
<span style={{ "fontSize": "13px", "color": "#6B6963" }}>{"Está no seu Certificado do MEI. Não sabe? Pode pular, eu acho para você depois."}</span>
</div>
{v.looking ? (<><div role="status" style={{ "display": "flex", "alignItems": "center", "gap": "10px", "fontSize": "15px", "color": "#6B6963" }}><span style={{ "width": "8px", "height": "8px", "borderRadius": "50%", "background": "#E4572E" }} />
{"Estou procurando seu MEI na Receita…"}</div>
</>) : null}
{v.found ? (<><div style={{ "padding": "16px", "border": "1px solid #ECEAE5", "borderRadius": "16px", "display": "flex", "flexDirection": "column", "gap": "4px" }}><span style={{ "display": "flex", "alignItems": "center", "gap": "8px", "fontSize": "14px", "fontWeight": "500", "color": "#157347" }}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" />
</svg>
{"Encontrei seu MEI"}</span>
<span style={{ "fontSize": "16px", "fontWeight": "500" }}>{"Juliana Alves · Cabeleireira"}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963" }}>{"Ativo desde março de 2021 · Madureira"}</span>
</div>
</>) : null}
</div>
</>) : null}
{v.wantsOpen ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "12px", "fontSize": "16px", "lineHeight": "1.55" }}><span>{"Abrir um MEI é grátis e leva uns 15 minutos. Você vai precisar de:"}</span>
<span style={{ "display": "flex", "flexDirection": "column", "gap": "8px", "paddingLeft": "4px" }}><span>{"· Conta gov.br (prata ou ouro)"}</span>
<span>{"· CPF e título de eleitor ou recibo do IR"}</span>
<span>{"· Endereço onde você trabalha"}</span>
</span>
<span style={{ "color": "#4A4843" }}>{"Quando terminar o cadastro aqui, eu te acompanho passo a passo."}</span>
</div>
</>) : null}
</div>
</>) : null}
{v.s5 ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "10px" }}>{(v.remOpts || []).map((o, o_i) => (<React.Fragment key={o_i}><button onClick={o.pick} aria-pressed={o.on} style={{ "display": "flex", "alignItems": "center", "gap": "14px", "textAlign": "left", "minHeight": "64px", "padding": "12px 16px", "border": `1px solid ${o.bd}`, "borderRadius": "16px", "background": "#FFFFFF", "fontFamily": "inherit", "cursor": "pointer" }}><span style={{ "flex": "1", "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "16px", "fontWeight": "500", "color": "#161616" }}>{o.t}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963" }}>{o.s}</span>
</span>
<span style={{ "width": "22px", "height": "22px", "borderRadius": "50%", "border": o.ring, "boxSizing": "border-box", "flex": "none" }} />
</button>
</React.Fragment>))}
</div>
</>) : null}
{v.s6 ? (<><div style={{ "display": "flex", "flexDirection": "column" }}>{(v.found3 || []).map((f, f_i) => (<React.Fragment key={f_i}><div style={{ "display": "flex", "gap": "14px", "padding": "14px 0", "borderBottom": "1px solid #ECEAE5" }}><span style={{ "width": "10px", "height": "10px", "borderRadius": "50%", "background": f.dot, "flex": "none", "marginTop": "6px" }} />
<span style={{ "display": "flex", "flexDirection": "column", "gap": "2px" }}><span style={{ "fontSize": "16px", "fontWeight": "500" }}>{f.t}</span>
<span style={{ "fontSize": "14px", "color": "#6B6963", "lineHeight": "1.4" }}>{f.s}</span>
</span>
</div>
</React.Fragment>))}
</div>
</>) : null}
<span style={{ "flex": "1" }} />
{v.notLast ? (<><div style={{ "display": "flex", "flexDirection": "column", "gap": "6px" }}><button onClick={v.next} style={{ "height": "52px", "border": "0", "borderRadius": "999px", "background": v.nextBg, "color": "#FFFFFF", "fontFamily": "inherit", "fontSize": "16px", "fontWeight": "500", "cursor": "pointer" }}>{"Continuar"}</button>
{v.canSkip ? (<><button onClick={v.skip} style={{ "height": "44px", "border": "0", "background": "none", "fontFamily": "inherit", "fontSize": "15px", "color": "#4A4843", "cursor": "pointer" }}>{"Pular por agora"}</button>
</>) : null}
</div>
</>) : null}
{v.isLast ? (<><a href="/app" style={{ "display": "flex", "alignItems": "center", "justifyContent": "center", "height": "52px", "borderRadius": "999px", "background": "#161616", "color": "#FFFFFF", "fontSize": "16px", "fontWeight": "500", "textDecoration": "none" }}>{"Começar a conversar"}</a>
</>) : null}
</div>
</div>
    </>
  );
}

class Logic extends DCLogic {
  constructor(...a) { super(...a); this.state = { step: 1, nome: '', job: null, mei: null, cnpj: '', looking: false, found: false, rem: 'wpp' }; }
  componentWillUnmount() { clearTimeout(this.t); }
  ok() { const s = this.state; return s.step === 1 ? !!s.nome.trim() : s.step === 2 ? !!s.job : s.step === 3 ? !!s.mei : s.step === 4 ? (s.mei === 'nao' || s.found) : true; }
  adv() { this.setState({ step: Math.min(6, this.state.step + 1) }); }
  renderVals() {
    const s = this.state; const nome = (s.nome || '').trim().split(' ')[0] || 'tudo bem';
    const T = {
      1: ['Oi! Eu sou o Emprio.', 'Vou cuidar da parte chata do seu MEI. Primeiro, como posso te chamar?'],
      2: ['Prazer, ' + nome + '. O que você faz?', 'Assim eu já sei quais regras e licenças valem para você.'],
      3: ['Você já tem MEI?', 'Tudo bem se ainda não tiver. Eu ajudo a abrir.'],
      4: s.mei !== 'nao' ? ['Vamos achar seu MEI', 'Com o CNPJ eu vejo seus pagamentos e pendências.'] : ['Eu te ajudo a abrir', 'É mais simples do que parece.'],
      5: ['Como prefere ser lembrada?', 'Eu aviso antes de cada vencimento. Nunca mando propaganda.'],
      6: ['Tudo pronto, ' + nome + '!', s.mei !== 'nao' ? 'Já dei uma olhada no seu MEI. Isto é o que encontrei:' : 'Isto é o que vamos fazer juntas:']
    }[s.step];
    const jobsL = ['Cabeleireira', 'Manicure', 'Eletricista', 'Entregador', 'Vendedora', 'Confeiteira', 'Costureira', 'Outro'];
    const pick = (on) => ({ bd: on ? '#161616' : '#DDDAD3', bg: on ? '#161616' : '#FFFFFF', fg: on ? '#FFFFFF' : '#161616' });
    const radio = (on) => ({ bd: on ? '#161616' : '#ECEAE5', ring: on ? '7px solid #161616' : '1.5px solid #CFCBC2' });
    const meiOpts = [['sim', 'Sim, já tenho', 'Vou buscar seus dados'], ['nao', 'Ainda não', 'Quero abrir meu MEI'], ['naosei', 'Não tenho certeza', 'Eu confiro para você']].map((o) => Object.assign({ t: o[1], s: o[2], on: s.mei === o[0] ? 'true' : 'false', pick: () => this.setState({ mei: o[0] }) }, radio(s.mei === o[0])));
    const remOpts = [['wpp', 'WhatsApp', 'Recomendado. Chega onde você já conversa.'], ['sms', 'SMS', 'Mensagem de texto no celular'], ['app', 'Só aqui no app', 'Você vê quando abrir o Emprio']].map((o) => Object.assign({ t: o[1], s: o[2], on: s.rem === o[0] ? 'true' : 'false', pick: () => this.setState({ rem: o[0] }) }, radio(s.rem === o[0])));
    const found3 = s.mei !== 'nao' ? [
      { t: 'DAS de novembro aberto', s: 'R$ 80,90, vence dia 20. Posso gerar o Pix.', dot: '#E4572E' },
      { t: 'Uma cobrança da Prefeitura', s: 'Parece indevida. Eu te explico e ajudo a cancelar.', dot: '#E4572E' },
      { t: 'O resto está em dia', s: 'Cadastro ativo e DAS dos outros meses pagos.', dot: '#157347' }
    ] : [
      { t: 'Abrir seu MEI', s: 'Eu te guio no Portal do Empreendedor, é grátis.', dot: '#E4572E' },
      { t: 'Ver as licenças do Rio', s: 'O que vale para a sua atividade.', dot: '#CFCBC2' },
      { t: 'Lembrar do primeiro DAS', s: 'Eu aviso antes de vencer.', dot: '#CFCBC2' }
    ];
    return {
      title: T[0], sub: T[1], s1: s.step === 1, s2: s.step === 2, s3: s.step === 3, s4: s.step === 4, s5: s.step === 5, s6: s.step === 6,
      pct: Math.round(s.step / 6 * 100) + '%', pctNum: Math.round(s.step / 6 * 100),
      back: () => this.setState({ step: Math.max(1, s.step - 1) }), noBack: s.step === 1, backOp: s.step === 1 ? 0.3 : 1,
      nome: s.nome, onNome: (e) => this.setState({ nome: e.target.value }),
      jobs: jobsL.map((l) => Object.assign({ label: l, on: s.job === l ? 'true' : 'false', pick: () => this.setState({ job: l }) }, pick(s.job === l))),
      meiOpts: meiOpts, remOpts: remOpts, found3: found3,
      hasMei: s.mei !== 'nao', wantsOpen: s.mei === 'nao',
      cnpj: s.cnpj, onCnpj: (e) => {
        const d = e.target.value.replace(/\D/g, '').slice(0, 14);
        const f = d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
        this.setState({ cnpj: f, found: false });
        if (d.length === 14) { this.setState({ looking: true }); clearTimeout(this.t); this.t = setTimeout(() => this.setState({ looking: false, found: true }), 1100); }
      },
      looking: s.looking, found: s.found,
      notLast: s.step < 6, isLast: s.step === 6,
      nextBg: this.ok() ? '#161616' : '#CFCBC2', next: () => { if (this.ok()) this.adv(); },
      canSkip: s.step === 4 && s.mei !== 'nao', skip: () => { this.setState({ found: true }); this.adv(); }
    };
  }
}

export default class Onboarding extends Logic {
  render() {
    return view(this.renderVals());
  }
}
