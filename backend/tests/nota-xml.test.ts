// XML de nota fiscal lido sem modelo (SPEC Parte II, CA-DOC-5). Amostras sintéticas no formato dos leiautes públicos.
import { describe, expect, it } from "vitest";
import { looksLikeNotaXml, papelDoMei, parseNotaXml } from "../src/engines/nota-xml.js";

const MEI = "48173629000160";
const CHAVE = "33045572248173629000160000000000014226110000000017";

const NFSE = `<?xml version="1.0" encoding="UTF-8"?>
<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00">
  <infNFSe Id="NFS${CHAVE}">
    <xLocEmi>Rio de Janeiro</xLocEmi>
    <nNFSe>142</nNFSe>
    <dhProc>2026-10-03T10:12:00-03:00</dhProc>
    <emit><CNPJ>${MEI}</CNPJ><xNome>RAFAEL SOUZA INSTALACOES ELETRICAS</xNome></emit>
    <valores><vLiq>1150.00</vLiq></valores>
    <DPS versao="1.00"><infDPS Id="DPS1">
      <dhEmi>2026-10-03T10:00:00-03:00</dhEmi>
      <dCompet>2026-10-02</dCompet>
      <prest><CNPJ>${MEI}</CNPJ></prest>
      <toma><CNPJ>37291584000101</CNPJ><xNome>Bar &amp; Restaurante Sabor de Botafogo Ltda</xNome></toma>
      <serv><cServ><cTribNac>070201</cTribNac><xDescServ>Instalação elétrica <![CDATA[comercial]]></xDescServ></cServ></serv>
      <valores><vServPrest><vServ>1150.00</vServ></vServPrest></valores>
    </infDPS></DPS>
  </infNFSe>
</NFSe>`;

const NFE = `<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><NFe><infNFe Id="NFe33261060384715000117550010000012341000012345" versao="4.00">
  <ide><nNF>1234</nNF><dhEmi>2026-11-05T09:00:00-03:00</dhEmi></ide>
  <emit><CNPJ>60384715000117</CNPJ><xNome>Distribuidora Elétrica Ltda</xNome></emit>
  <dest><CNPJ>${MEI}</CNPJ><xNome>RAFAEL SOUZA</xNome></dest>
  <det nItem="1"><prod><xProd>Disjuntor DIN 20A</xProd></prod></det>
  <det nItem="2"><prod><xProd>Cabo flexível 2,5mm</xProd></prod></det>
  <total><ICMSTot><vNF>389.90</vNF></ICMSTot></total>
</infNFe></NFe></nfeProc>`;

describe("NFS-e nacional", () => {
  it("lê número, chave, datas, partes, serviço e valor", () => {
    const r = parseNotaXml(NFSE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.nota).toMatchObject({
      modelo: "NFSE_NACIONAL", chave: CHAVE, numero: "142", dataEmissao: "2026-10-03", dataCompetencia: "2026-10-02",
      emitente: { doc: MEI }, destinatario: { doc: "37291584000101", nome: "Bar & Restaurante Sabor de Botafogo Ltda" },
      descricao: "Instalação elétrica comercial", codigoServico: "070201", valor: 115000,
    });
    expect(papelDoMei(r.nota, MEI)).toBe("RECEITA");
  });
  it("sem valor → erro, sem chute", () => {
    expect(parseNotaXml(NFSE.replace(/<vServ>1150.00<\/vServ>/, "").replace(/<vLiq>1150.00<\/vLiq>/, "")).ok).toBe(false);
  });
  it("CNPJ com dígito inválido vira null", () => {
    const r = parseNotaXml(NFSE.replace("<CNPJ>37291584000101</CNPJ>", "<CNPJ>37291584000199</CNPJ>"));
    expect(r.ok && r.nota.destinatario.doc).toBeNull();
  });
});

describe("NF-e de produto", () => {
  it("compra do MEI vira despesa, com itens na descrição", () => {
    const r = parseNotaXml(NFE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.nota).toMatchObject({ modelo: "NFE", numero: "1234", dataEmissao: "2026-11-05", valor: 38990, chave: "33261060384715000117550010000012341000012345" });
    expect(r.nota.descricao).toBe("Disjuntor DIN 20A; Cabo flexível 2,5mm");
    expect(papelDoMei(r.nota, MEI)).toBe("DESPESA");
    expect(papelDoMei(r.nota, "11222333000181")).toBe("ALHEIA");
  });
});

describe("segurança e reconhecimento", () => {
  it("recusa DOCTYPE/ENTITY e arquivo grande", () => {
    expect(parseNotaXml(`<!DOCTYPE x [<!ENTITY a "b">]>${NFSE}`).ok).toBe(false);
    expect(parseNotaXml(NFSE + " ".repeat(1_000_001)).ok).toBe(false);
  });
  it("reconhece só XML de nota", () => {
    expect(looksLikeNotaXml(NFSE)).toBe(true);
    expect(looksLikeNotaXml(NFE)).toBe(true);
    expect(looksLikeNotaXml("<html><body>oi</body></html>")).toBe(false);
    expect(parseNotaXml("<pedido><valor>10</valor></pedido>").ok).toBe(false);
  });
});

// Estrutura do XML fictício real do usuário (Nota Carioca / ABRASF, CompNfse > Nfse > InfNfse), anonimizada.
const ABRASF = `<?xml version="1.0" encoding="utf-8"?>
<CompNfse>
  <!--NOTA FICTÍCIA PARA TESTE.-->
  <Nfse><InfNfse>
    <Numero>5</Numero><CodigoVerificacao>FIC000005</CodigoVerificacao><DataEmissao>2026-11-06T10:00:00</DataEmissao>
    <Prestador><CpfCnpj><Cnpj>48173629000160</Cnpj></CpfCnpj><RazaoSocial>MEI FICTICIO Ateliê Exemplo</RazaoSocial></Prestador>
    <Tomador><IdentificacaoTomador><CpfCnpj><Cnpj>37291584000101</Cnpj></CpfCnpj></IdentificacaoTomador><RazaoSocial>Empresa Fictícia 11 Ltda</RazaoSocial></Tomador>
    <Servico><Discriminacao>Suporte técnico em informática</Discriminacao><ItemListaServico>1.07</ItemListaServico>
      <Valores><ValorServicos>416.88</ValorServicos><ValorIss>8.34</ValorIss></Valores></Servico>
  </InfNfse></Nfse>
</CompNfse>`;

describe("NFS-e ABRASF / Nota Carioca", () => {
  it("lê o leiaute CompNfse/InfNfse, inclusive fictício", () => {
    expect(looksLikeNotaXml(ABRASF)).toBe(true);
    const r = parseNotaXml(ABRASF);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.nota).toMatchObject({ modelo: "NFSE_ABRASF", numero: "5", dataEmissao: "2026-11-06", valor: 41_688, codigoServico: "1.07",
      emitente: { doc: MEI, nome: "MEI FICTICIO Ateliê Exemplo" }, destinatario: { doc: "37291584000101", nome: "Empresa Fictícia 11 Ltda" } });
    expect(papelDoMei(r.nota, MEI)).toBe("RECEITA");
  });
  it("CNPJ com dígito inválido não derruba a leitura (o documento fica nulo)", () => {
    const r = parseNotaXml(ABRASF.replace(MEI, "00000000000101"));
    expect(r.ok && r.nota.emitente.doc).toBeNull();
  });
});
