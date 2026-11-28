import { brl, fmtDoc, type Case } from "./cases.js";

const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const money = (n: number) => `R$ ${brl(n)}`;
const issOf = (c: Case) => (c.expected.aliquota ? Math.round((c.expected.valor_servico - c.expected.descontos) * c.expected.aliquota * 100) / 100 : 0);
const qr = (seed: string) => {
  let s = 0; for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  let cells = "";
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) {
    const finder = (x < 7 && y < 7) || (x > 17 && y < 7) || (x < 7 && y > 17);
    s = (s * 1664525 + 1013904223) >>> 0;
    const on = finder ? (x % 18 < 7 && y % 18 < 7 ? !(x % 18 > 0 && x % 18 < 6 && y % 18 > 0 && y % 18 < 6 && !(x % 18 > 1 && x % 18 < 5 && y % 18 > 1 && y % 18 < 5)) : false) : (s >>> 16) & 1;
    if (on) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  return `<svg viewBox="0 0 25 25" width="86" height="86" shape-rendering="crispEdges">${cells}</svg>`;
};

const BASE = `*{box-sizing:border-box;margin:0;padding:0}body{background:#fff;color:#000}`;

export function danfse(c: Case): string {
  const e = c.expected, iss = issOf(c), retido = e.iss_retido;
  const cell = (l: string, v: string, w = "25%") => `<div class="f" style="width:${w}"><b>${l}</b><span>${v}</span></div>`;
  const party = (p: Case["emit"], emit: boolean) => `
    <div class="row">${cell("CNPJ / CPF / NIF", fmtDoc(p.doc), "25%")}${cell("Inscrição Municipal", p.im, "25%")}${cell("Telefone", "(21) 9" + p.doc.slice(0, 4) + "-" + p.doc.slice(4, 8), "25%")}${cell("Simples Nacional na Data de Competência", emit && p.doc === "48173629000160" ? "Optante - Microempreendedor Individual (MEI)" : emit ? "Não Optante" : "-", "25%")}</div>
    <div class="row">${cell("Nome / Nome Empresarial", p.nome, "50%")}${cell("E-mail", p.nome.split(" ")[0]!.toLowerCase().replace(/\W/g, "") + "@email.com.br", "50%")}</div>
    <div class="row">${cell("Endereço", p.end, "50%")}${cell("Município", `${p.municipio} - ${p.uf}`, "30%")}${cell("CEP", p.cep, "20%")}</div>`;
  return `<!doctype html><meta charset="utf-8"><style>${BASE}
  body{width:794px;height:1123px;padding:26px 28px;font-family:Arial,Helvetica,sans-serif;font-size:9.5px;line-height:1.25}
  .hd{display:flex;border:1px solid #000;align-items:center}.hd>div{padding:8px}.logo{width:150px;font-size:22px;font-weight:700;color:#1a5a3a}.logo small{display:block;font-size:8px;font-weight:400;color:#333}
  .tit{flex:1;text-align:center}.tit h1{font-size:15px}.tit p{font-size:11px}.tit .m{margin-top:3px;font-size:9px}
  .sec{margin-top:6px;border:1px solid #000;border-bottom:0}.sec>h2{background:#e6e6e6;font-size:9.5px;padding:3px 6px;border-bottom:1px solid #000;letter-spacing:.3px}
  .row{display:flex;border-bottom:1px solid #000}.f{padding:3px 6px;border-right:1px solid #bbb;min-height:27px}.f:last-child{border-right:0}
  .f b{display:block;font-size:7.5px;font-weight:700;color:#222;margin-bottom:1px}.f span{font-size:9.5px;word-break:break-word}
  .desc{padding:4px 6px;border-bottom:1px solid #000;min-height:46px}.desc b{display:block;font-size:7.5px}
  .tot .f span{font-size:10.5px;font-weight:700}
  </style><body>
  <div class="hd"><div class="logo">NFS-e<small>Nota Fiscal de Serviço eletrônica</small></div>
   <div class="tit"><h1>DANFSe v1.0</h1><p>Documento Auxiliar da NFS-e</p><p class="m">Prefeitura Municipal de ${e.municipio_incidencia} - Secretaria Municipal de Fazenda</p></div>
   <div>${qr(e.chave_acesso!)}</div></div>
  <div class="sec" style="margin-top:0;border-top:0">
   <div class="row"><div class="f" style="width:100%"><b>Chave de Acesso da NFS-e</b><span style="letter-spacing:.8px">${e.chave_acesso}</span></div></div>
   <div class="row">${cell("Número da NFS-e", e.numero)}${cell("Competência da NFS-e", dmy(e.competencia + "-01"))}${cell("Data e Hora da emissão da NFS-e", `${dmy(e.data_emissao)} ${c.hora}`)}${cell("Situação", "NFS-e Gerada")}</div>
   <div class="row">${cell("Número da DPS", c.dpsNumero)}${cell("Série da DPS", c.dpsSerie)}${cell("Data e Hora da emissão da DPS", `${dmy(e.data_emissao)} ${c.hora}`)}${cell("Ambiente Gerador", "Sistema Nacional NFS-e")}</div></div>
  <div class="sec"><h2>EMITENTE DA NFS-e</h2>${party(c.emit, true)}</div>
  <div class="sec"><h2>TOMADOR DO SERVIÇO</h2>${party(c.tom, false)}</div>
  <div class="sec"><h2>INTERMEDIÁRIO DO SERVIÇO</h2><div class="row"><div class="f" style="width:100%"><span>NÃO IDENTIFICADO NA NFS-e</span></div></div></div>
  <div class="sec"><h2>SERVIÇO PRESTADO</h2>
   <div class="row">${cell("Código de Tributação Nacional", `${e.codigo_servico} - Serviços de ${c.meta.ocupacao === "pintor" ? "pintura e reparação" : "execução técnica"}`, "40%")}${cell("Código de Tributação Municipal", c.codMunicipal, "20%")}${cell("Local da Prestação", `${e.municipio_incidencia} - RJ`, "25%")}${cell("País da Prestação", "-", "15%")}</div>
   <div class="desc"><b>Descrição do Serviço</b>${e.descricao}</div></div>
  <div class="sec"><h2>TRIBUTAÇÃO MUNICIPAL</h2>
   <div class="row">${cell("Tributação do ISSQN", "Operação Tributável", "25%")}${cell("País Resultado da Prestação", "-", "25%")}${cell("Município de Incidência do ISSQN", `${e.municipio_incidencia} - RJ`, "30%")}${cell("Regime Especial de Tributação", "Nenhum", "20%")}</div>
   <div class="row">${cell("Tipo de Imunidade", "-")}${cell("Suspensão da Exigibilidade do ISSQN", "Não")}${cell("Número Processo Suspensão", "-")}${cell("Benefício Municipal", "-")}</div>
   <div class="row">${cell("Valor do Serviço", money(e.valor_servico))}${cell("Desconto Incondicionado", e.descontos ? money(e.descontos) : "-")}${cell("Total Deduções/Reduções", "-")}${cell("Cálculo do BM", "-")}</div>
   <div class="row">${cell("BC ISSQN", money(e.valor_servico - e.descontos))}${cell("Alíquota Aplicada", e.aliquota ? (e.aliquota * 100).toFixed(2).replace(".", ",") + "%" : "-")}${cell("Retenção do ISSQN", retido ? "Retido pelo Tomador" : "Não Retido")}${cell("ISSQN Apurado", iss ? money(iss) : "-")}</div></div>
  <div class="sec"><h2>TRIBUTAÇÃO FEDERAL</h2>
   <div class="row">${cell("IRRF", "-")}${cell("Contribuição Previdenciária - Retida", "-")}${cell("Contribuições Sociais - Retidas", "-")}${cell("Descrição Contrib. Sociais - Retidas", "-")}</div>
   <div class="row">${cell("PIS - Débito Apuração Própria", "-")}${cell("COFINS - Débito Apuração Própria", "-")}${cell("", "", "50%")}</div></div>
  <div class="sec tot"><h2>VALOR TOTAL DA NFS-E</h2>
   <div class="row">${cell("Valor do Serviço", money(e.valor_servico))}${cell("Desconto Condicionado", "-")}${cell("Desconto Incondicionado", e.descontos ? money(e.descontos) : "-")}${cell("ISSQN Retido", retido ? money(iss) : "-")}</div>
   <div class="row">${cell("IRRF, CP, CSLL - Retidos", "-")}${cell("PIS/COFINS - Retidos", "-")}${cell("", "")}${cell("Valor Líquido da NFS-e", money(e.valor_liquido))}</div></div>
  <div class="sec"><h2>TOTAIS APROXIMADOS DOS TRIBUTOS</h2>
   <div class="row">${cell("Federais", "-", "33%")}${cell("Estaduais", "-", "33%")}${cell("Municipais", iss ? money(iss) : "-", "34%")}</div></div>
  <div class="sec"><h2>INFORMAÇÕES COMPLEMENTARES</h2><div class="desc" style="min-height:34px">${c.meta.papel === "rafael_emitente" ? "Documento emitido por ME ou EPP optante pelo Simples Nacional / MEI." : "NFS-e emitida conforme DPS " + c.dpsNumero + " série " + c.dpsSerie + "."}</div></div>
  </body>`;
}

export function carioca(c: Case): string {
  const e = c.expected, iss = issOf(c);
  const box = (l: string, v: string, w: string) => `<td style="width:${w}"><i>${l}</i><br><b>${v}</b></td>`;
  const party = (title: string, p: Case["emit"]) => `<table class="t"><tr><th colspan="4">${title}</th></tr>
    <tr>${box("Razão Social / Nome", p.nome, "50%")}${box(p.doc.length === 14 ? "CNPJ" : "CPF", fmtDoc(p.doc), "25%")}${box("Inscrição Municipal", p.im, "25%")}</tr>
    <tr>${box("Endereço", p.end, "50%")}${box("Município", p.municipio, "25%")}${box("UF", p.uf, "25%")}</tr></table>`;
  return `<!doctype html><meta charset="utf-8"><style>${BASE}
  body{width:794px;height:800px;padding:30px 34px;font-family:"Times New Roman",Times,serif;font-size:11px;background:#fffdf5}
  .top{display:flex;border:2px solid #000}.top>div{padding:8px}.brasao{width:90px;text-align:center;font-size:9px;border-right:1px solid #000}.brasao div{width:52px;height:52px;border-radius:50%;border:2px solid #333;margin:0 auto 3px}
  .ttl{flex:1;text-align:center}.ttl h1{font-size:14px}.ttl h2{font-size:12px;margin-top:2px}.ttl p{font-size:10px}
  .nn{width:200px;border-left:1px solid #000;font-size:10px}.nn b{font-size:15px;display:block}
  .t{width:100%;border-collapse:collapse;margin-top:6px;border:1px solid #000}.t th{background:#ddd;text-align:left;padding:3px 6px;font-size:11px;border-bottom:1px solid #000}
  .t td{padding:3px 6px;vertical-align:top;border-right:1px solid #999}.t i{font-size:8.5px;color:#333}.t b{font-size:11px}
  .disc{border:1px solid #000;margin-top:6px;min-height:130px;padding:6px 8px;font-size:11.5px}.disc h3{font-size:11px;background:#ddd;margin:-6px -8px 6px;padding:3px 8px;border-bottom:1px solid #000}
  .foot{margin-top:8px;font-size:9px;text-align:center;color:#333}
  </style><body>
  <div class="top"><div class="brasao"><div></div>PREFEITURA DA CIDADE DO RIO DE JANEIRO</div>
   <div class="ttl"><h1>PREFEITURA DA CIDADE DO RIO DE JANEIRO</h1><p>SECRETARIA MUNICIPAL DE FAZENDA</p><h2>NOTA FISCAL DE SERVIÇOS ELETRÔNICA - NFS-e</h2></div>
   <div class="nn">Número da Nota<b>${e.numero}</b>Data e Hora de Emissão<br><b style="font-size:11px">${dmy(e.data_emissao)} ${c.hora}</b>Competência: <b style="font-size:11px;display:inline">${e.competencia.slice(5)}/${e.competencia.slice(0, 4)}</b><br>Código de Verificação: <b style="font-size:11px;display:inline">${c.dpsNumero}${c.codMunicipal}X${c.emit.doc.slice(0, 3)}</b></div></div>
  ${party("PRESTADOR DE SERVIÇOS", c.emit)}
  ${party("TOMADOR DE SERVIÇOS", c.tom)}
  <div class="disc"><h3>DISCRIMINAÇÃO DOS SERVIÇOS</h3>${e.descricao}</div>
  <table class="t"><tr><th colspan="4">CÓDIGO DO SERVIÇO / ATIVIDADE</th></tr><tr>${box("Código do Serviço", `${e.codigo_servico} - Serviços técnicos e especializados`, "50%")}${box("Local da Prestação / Município de Incidência", e.municipio_incidencia + " - RJ", "30%")}${box("ISS Retido", e.iss_retido ? "SIM" : "NÃO", "20%")}</tr></table>
  <table class="t"><tr><th colspan="4">VALORES</th></tr>
   <tr>${box("Valor dos Serviços", money(e.valor_servico), "25%")}${box("(-) Deduções", "R$ 0,00", "25%")}${box("(-) Desconto Incondicionado", money(e.descontos), "25%")}${box("(=) Base de Cálculo", money(e.valor_servico - e.descontos), "25%")}</tr>
   <tr>${box("Alíquota", ((e.aliquota ?? 0) * 100).toFixed(2).replace(".", ",") + "%", "25%")}${box("Valor do ISS", money(iss), "25%")}${box("(-) ISS Retido", e.iss_retido ? money(iss) : "R$ 0,00", "25%")}${box("VALOR LÍQUIDO DA NOTA", money(e.valor_liquido), "25%")}</tr></table>
  <p class="foot">Esta NFS-e foi emitida no sistema Nota Carioca. A autenticidade pode ser verificada no portal da Prefeitura informando o Código de Verificação.</p>
  </body>`;
}

export function avulsa(c: Case): string {
  const e = c.expected;
  return `<!doctype html><meta charset="utf-8"><style>${BASE}
  body{width:794px;height:640px;padding:30px 40px;font-family:"Courier New",monospace;font-size:13px;background:#fbf7ec}
  h1{text-align:center;font-size:20px;letter-spacing:3px;border-bottom:2px solid #000;padding-bottom:6px}
  .n{display:flex;justify-content:space-between;margin:10px 0;font-size:14px}
  .l{margin:7px 0;line-height:1.5}.l b{font-weight:700}.hand{font-family:"Bradley Hand","Segoe Script","Comic Sans MS",cursive;font-size:16px;color:#1c2f8f}
  .v{border:2px solid #000;padding:8px;margin-top:14px;font-size:16px;text-align:right}
  .sig{margin-top:34px;text-align:center;border-top:1px solid #000;width:300px;margin-left:auto;padding-top:3px;font-size:11px}
  </style><body>
  <h1>RECIBO DE PRESTAÇÃO DE SERVIÇOS</h1>
  <div class="n"><span>Nº <b>${e.numero}</b></span><span>${e.municipio_incidencia ?? c.emit.municipio}, ${dmy(e.data_emissao)}</span></div>
  <div class="l"><b>PRESTADOR:</b> ${c.emit.nome}<br>${c.emit.doc.length === 14 ? "CNPJ" : "CPF"} ${fmtDoc(c.emit.doc)} - ${c.emit.end} - ${c.emit.municipio}/${c.emit.uf}</div>
  <div class="l"><b>CLIENTE:</b> ${c.tom.nome}<br>${c.tom.doc.length === 14 ? "CNPJ" : "CPF"} ${fmtDoc(c.tom.doc)} - ${c.tom.municipio}/${c.tom.uf}</div>
  <div class="l"><b>REFERENTE A:</b><br><span class="hand">${e.descricao}</span></div>
  <div class="v">TOTAL RECEBIDO: <b>${money(e.valor_servico)}</b></div>
  <div class="sig">${c.emit.nome}</div>
  </body>`;
}
export const renderHtml = (c: Case) => (c.meta.layout === "danfse" ? danfse(c) : c.meta.layout === "carioca" ? carioca(c) : avulsa(c));
