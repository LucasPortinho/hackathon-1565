// Definição determinística dos casos do dataset sintético (sem empresas reais; CNPJ/CPF gerados com dígito verificador válido).
export type Layout = "danfse" | "carioca" | "avulsa";
export type Degradation = "clean" | "phone" | "lowres" | "blur" | "rot90" | "crop";

export interface Party { nome: string; doc: string; municipio: string; uf: string; end: string; cep: string; im: string }
export interface Expected {
  emitente: { nome: string; doc: string; municipio: string; uf: string };
  tomador: { nome: string; doc: string; municipio: string; uf: string };
  numero: string; chave_acesso: string | null; competencia: string; data_emissao: string;
  codigo_servico: string | null; descricao: string; municipio_incidencia: string | null; iss_retido: boolean;
  aliquota: number | null; valor_servico: number; descontos: number; valor_liquido: number;
}
export interface Meta { id: string; layout: Layout; degradation: Degradation; papel: "rafael_emitente" | "rafael_tomador" | "terceiros"; ocupacao: string }
export interface Case { meta: Meta; emit: Party; tom: Party; expected: Expected; hora: string; dpsNumero: string; dpsSerie: string; codMunicipal: string }

// PRNG determinístico (mulberry32) a partir de string.
function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function cnpj(seed: string): string {
  const r = seeded(seed); const d = Array.from({ length: 8 }, () => Math.floor(r() * 10)).concat([0, 0, 0, 1]);
  const dv = (n: number[], w: number[]) => { const s = n.reduce((acc, v, i) => acc + v * w[i]!, 0) % 11; return s < 2 ? 0 : 11 - s; };
  const d1 = dv(d, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]); const d2 = dv([...d, d1], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return [...d, d1, d2].join("");
}
export function cpf(seed: string): string {
  const r = seeded(seed); const d = Array.from({ length: 9 }, () => Math.floor(r() * 10));
  const dv = (n: number[]) => { const s = n.reduce((acc, v, i) => acc + v * (n.length + 1 - i), 0) % 11; return s < 2 ? 0 : 11 - s; };
  const d1 = dv(d); const d2 = dv([...d, d1]); return [...d, d1, d2].join("");
}
export const fmtDoc = (d: string) => d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5") : d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
export const brl = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = (n: number) => Math.round(n * 100) / 100;

// Rafael: DEMO_PROFILE de src/defaults/demo.ts (duplicado aqui de propósito para o gerador não depender do código do app).
const RAFAEL: Party = { nome: "RAFAEL SOUZA INSTALACOES ELETRICAS", doc: "48173629000160", municipio: "Rio de Janeiro", uf: "RJ", end: "Rua General Polidoro, 214, Botafogo", cep: "22280-004", im: "04.118.226" };
const mk = (nome: string, doc: string, end: string, cep: string, municipio = "Rio de Janeiro", uf = "RJ"): Party => ({ nome, doc, municipio, uf, end, cep, im: String(1000000 + Math.floor(seeded(doc)() * 8999999)) });

const P = {
  condominio: mk("CONDOMINIO DO EDIFICIO MAR AZUL", cnpj("cond"), "Rua Voluntários da Pátria, 301, Botafogo", "22270-010"),
  mariana: mk("Mariana Costa Albuquerque", cpf("mariana"), "Rua Real Grandeza, 88 ap 402, Botafogo", "22281-034"),
  clinica: mk("CLINICA BEM ESTAR HUMAITA LTDA", cnpj("clinica"), "Rua Humaitá, 110, Humaitá", "22261-000"),
  hairdresser: mk("SALAO ESPACO CARLA FERREIRA ME", cnpj("carla"), "Rua Conde de Bonfim, 405 loja B, Tijuca", "20520-054"),
  baker: mk("PADARIA E CONFEITARIA DOCE ALVORADA EIRELI", cnpj("alvorada"), "Rua Dias da Cruz, 520, Méier", "20720-011"),
  photo: mk("LUCAS MENDONCA FOTOGRAFIA", cnpj("lucas"), "Av. Nossa Senhora de Copacabana, 1020 sala 305, Copacabana", "22060-002"),
  painter: mk("JOSE ROBERTO PINTURAS E REFORMAS", cnpj("zeroberto"), "Rua Barão de Mesquita, 250, Tijuca", "20540-001"),
  eletrica: mk("ANDRE LUIZ TEIXEIRA INSTALACOES ELETRICAS", cnpj("andre"), "Rua Cardoso de Morais, 77, Bonsucesso", "21032-000"),
  restaurante: mk("BAR E RESTAURANTE SABOR DE BOTAFOGO LTDA", cnpj("sabor"), "Rua Voluntários da Pátria, 45, Botafogo", "22270-000"),
  academia: mk("ACADEMIA MOVIMENTO FLAMENGO LTDA", cnpj("academia"), "Rua do Catete, 330, Flamengo", "22220-001"),
  noiva: mk("Fernanda Lima Rocha", cpf("fernanda"), "Rua Maxwell, 190, Vila Isabel", "20541-100"),
  produtora: mk("PRODUTORA CINE RIO EVENTOS LTDA", cnpj("cinerio"), "Rua da Passagem, 123, Botafogo", "22290-030"),
  hotel: mk("HOTEL PRAIA VERMELHA LTDA", cnpj("hotel"), "Av. Pasteur, 520, Urca", "22290-240"),
  seu: mk("Carlos Eduardo Pereira", cpf("carlos"), "Rua Uruguai, 410, Andaraí", "20510-060"),
  escola: mk("ESCOLA MUNICIPAL BARAO DO RIO LTDA", cnpj("escola"), "Rua Haddock Lobo, 12, Tijuca", "20260-130"),
  mercado: mk("MERCADINHO SANTA CLARA LTDA", cnpj("santaclara"), "Rua Santa Clara, 70, Copacabana", "22041-010"),
  oficina: mk("OFICINA AUTO CENTER MADUREIRA LTDA", cnpj("madureira"), "Estrada do Portela, 300, Madureira", "21351-000"),
  lojaRoupa: mk("BOUTIQUE LUA NOVA COMERCIO DE ROUPAS ME", cnpj("luanova"), "Rua Visconde de Pirajá, 550, Ipanema", "22410-002"),
};

interface Def {
  id: string; layout: Layout; degradation: Degradation; papel: Meta["papel"]; ocupacao: string; emit: Party; tom: Party;
  data: string; competencia: string; numero: string; codigo: string; descricao: string; incid?: string;
  valor: number; desconto?: number; aliquota: number | null; retido?: boolean; hora: string;
}

const DEFS: Def[] = [
  { id: "01", layout: "danfse", degradation: "clean", papel: "rafael_emitente", ocupacao: "eletricista", emit: RAFAEL, tom: P.condominio, data: "2026-10-07", competencia: "2026-10", numero: "158", codigo: "07.02.01", descricao: "Troca do quadro de distribuição das áreas comuns, substituição de 12 disjuntores e revisão do aterramento do bloco B.", valor: 5600, aliquota: 0.02, hora: "10:42:17" },
  { id: "02", layout: "danfse", degradation: "phone", papel: "rafael_emitente", ocupacao: "eletricista", emit: RAFAEL, tom: P.mariana, data: "2026-11-11", competencia: "2026-11", numero: "171", codigo: "07.02.01", descricao: "Instalação de 6 pontos de tomada e 3 luminárias de embutir na sala e cozinha, com material fornecido pelo prestador.", valor: 3280.5, desconto: 180.5, aliquota: 0.02, hora: "16:05:51" },
  { id: "03", layout: "danfse", degradation: "lowres", papel: "rafael_emitente", ocupacao: "eletricista", emit: RAFAEL, tom: P.clinica, data: "2026-08-03", competencia: "2026-08", numero: "133", codigo: "07.02.01", descricao: "Manutenção preventiva do sistema elétrico da clínica, incluindo teste de nobreak e substituição de reatores.", valor: 8200, desconto: 200, aliquota: 0.05, retido: true, hora: "09:12:40" },
  { id: "04", layout: "carioca", degradation: "clean", papel: "rafael_emitente", ocupacao: "eletricista", emit: RAFAEL, tom: P.restaurante, data: "2026-07-14", competencia: "2026-07", numero: "2026/000122", codigo: "07.02", descricao: "Adequação da instalação elétrica da cozinha industrial: novo circuito para forno combinado e câmara fria.", valor: 6347.9, aliquota: 0.02, hora: "14:30:08" },
  { id: "05", layout: "avulsa", degradation: "crop", papel: "rafael_emitente", ocupacao: "eletricista", emit: RAFAEL, tom: P.seu, data: "2026-09-22", competencia: "2026-09", numero: "0047", codigo: "-", descricao: "Conserto de curto-circuito e troca de fiação do chuveiro elétrico", valor: 435, aliquota: null, hora: "11:00:00" },
  { id: "06", layout: "danfse", degradation: "clean", papel: "rafael_tomador", ocupacao: "cabeleireiro", emit: P.hairdresser, tom: RAFAEL, data: "2026-10-19", competencia: "2026-10", numero: "2203", codigo: "06.01.01", descricao: "Serviços de corte e escova realizados na equipe do contratante para ensaio de divulgação.", valor: 780, desconto: 30, aliquota: 0.03, hora: "18:44:03" },
  { id: "07", layout: "carioca", degradation: "phone", papel: "rafael_tomador", ocupacao: "fotógrafo", emit: P.photo, tom: RAFAEL, data: "2026-09-05", competencia: "2026-09", numero: "2026/000311", codigo: "13.05", descricao: "Ensaio fotográfico institucional da empresa e tratamento de 30 imagens para o site.", valor: 1450, aliquota: 0.05, retido: true, hora: "10:15:29" },
  { id: "08", layout: "avulsa", degradation: "blur", papel: "rafael_tomador", ocupacao: "pintor", emit: P.painter, tom: RAFAEL, data: "2026-08-27", competencia: "2026-08", numero: "0212", codigo: "-", descricao: "Pintura da fachada da sala comercial, duas demãos com tinta acrílica, mão de obra e material", valor: 2890.75, aliquota: null, hora: "17:20:00" },
  { id: "09", layout: "danfse", degradation: "clean", papel: "terceiros", ocupacao: "padeiro", emit: P.baker, tom: P.noiva, data: "2026-10-30", competencia: "2026-10", numero: "9087", codigo: "17.12.01", descricao: "Fornecimento de bolo de casamento de 3 andares e 120 docinhos finos para recepção, com entrega e montagem no local.", valor: 1865.9, desconto: 65.9, aliquota: 0.05, hora: "08:58:11" },
  { id: "10", layout: "danfse", degradation: "rot90", papel: "terceiros", ocupacao: "cabeleireiro", emit: P.hairdresser, tom: P.produtora, data: "2026-11-03", competencia: "2026-10", numero: "2241", codigo: "06.01.01", descricao: "Cabelo e maquiagem de 4 pessoas para gravação publicitária, diária de 8 horas.", valor: 2400, aliquota: 0.03, retido: true, hora: "19:02:45" },
  { id: "11", layout: "danfse", degradation: "blur", papel: "terceiros", ocupacao: "fotógrafo", emit: P.photo, tom: P.hotel, data: "2026-09-18", competencia: "2026-09", numero: "412", codigo: "13.05.01", descricao: "Cobertura fotográfica de evento corporativo com 6 horas de duração e entrega de 250 fotos editadas.", valor: 3750, desconto: 250, aliquota: 0.05, hora: "21:33:57" },
  { id: "12", layout: "carioca", degradation: "clean", papel: "terceiros", ocupacao: "pintor", emit: P.painter, tom: P.escola, data: "2026-07-21", competencia: "2026-07", numero: "2026/000089", codigo: "07.02", descricao: "Pintura interna de 4 salas de aula e corredor, com lixamento, massa corrida e tinta lavável.", valor: 7120, aliquota: 0.05, retido: true, hora: "13:48:22" },
  { id: "13", layout: "carioca", degradation: "lowres", papel: "terceiros", ocupacao: "eletricista", emit: P.eletrica, tom: P.mercado, data: "2026-06-12", competencia: "2026-06", numero: "2026/000457", codigo: "07.02", descricao: "Troca de iluminação da loja por luminárias LED e instalação de 2 circuitos para balcões refrigerados.", valor: 4985.4, desconto: 85.4, aliquota: 0.02, hora: "09:41:30" },
  { id: "14", layout: "avulsa", degradation: "phone", papel: "terceiros", ocupacao: "cabeleireiro", emit: mk("Carla Ferreira Santos (MEI)", cnpj("carla2"), "Rua Conde de Bonfim, 405 loja B, Tijuca", "20520-054"), tom: P.lojaRoupa, data: "2026-10-09", competencia: "2026-10", numero: "0319", codigo: "-", descricao: "Penteado e maquiagem para desfile da coleção (3 modelos)", valor: 920, aliquota: null, hora: "15:10:00" },
  { id: "15", layout: "avulsa", degradation: "clean", papel: "terceiros", ocupacao: "padeiro", emit: mk("Marcos Antonio Dias (MEI)", cnpj("marcos"), "Rua Ana Néri, 188, Benfica", "20911-000"), tom: P.academia, data: "2026-11-20", competencia: "2026-11", numero: "0088", codigo: "-", descricao: "Fornecimento de 200 pães de queijo e 20 tortas salgadas para confraternização", valor: 1135.3, aliquota: null, hora: "07:30:00" },
  { id: "16", layout: "carioca", degradation: "rot90", papel: "terceiros", ocupacao: "fotógrafo", emit: P.photo, tom: P.oficina, data: "2026-08-14", competencia: "2026-08", numero: "2026/000290", codigo: "13.05", descricao: "Fotografia de 40 veículos do estoque com tratamento e publicação em catálogo digital.", valor: 1960, desconto: 160, aliquota: 0.05, hora: "12:27:14" },
  { id: "17", layout: "danfse", degradation: "crop", papel: "terceiros", ocupacao: "pintor", emit: P.painter, tom: P.condominio, data: "2026-05-29", competencia: "2026-05", numero: "233", codigo: "07.02.01", descricao: "Pintura da garagem e demarcação de 38 vagas, com tinta de demarcação viária e selador.", valor: 9460.2, aliquota: 0.05, retido: true, hora: "10:09:09" },
  { id: "18", layout: "avulsa", degradation: "blur", papel: "terceiros", ocupacao: "eletricista", emit: mk("Paulo Cesar Nunes (MEI)", cnpj("paulo"), "Rua Boa Vista, 95, Madureira", "21310-020"), tom: P.mariana, data: "2026-04-16", competencia: "2026-04", numero: "0012", codigo: "-", descricao: "Instalação de ar-condicionado split 12.000 BTU, mão de obra", valor: 650, aliquota: null, hora: "16:00:00" },
];

function chave(d: Def): string {
  const r = seeded("chave" + d.id);
  const num = d.numero.replace(/\D/g, "").padStart(13, "0");
  const aamm = d.competencia.slice(2, 4) + d.competencia.slice(5, 7);
  const cod = Array.from({ length: 9 }, () => Math.floor(r() * 10)).join("");
  const base = `3304557` + "1" + "2" + d.emit.doc.padStart(14, "0") + num + aamm + cod;
  return base + String(base.split("").reduce((a, v, i) => a + Number(v) * ((i % 9) + 2), 0) % 10);
}

export const CASES: Case[] = DEFS.map((d) => {
  const desc = d.desconto ?? 0;
  const iss = d.aliquota ? r2((d.valor - desc) * d.aliquota) : 0;
  const liquido = r2(d.valor - desc - (d.retido ? iss : 0));
  const incid = d.incid ?? "Rio de Janeiro";
  const r = seeded("dps" + d.id);
  return {
    meta: { id: d.id, layout: d.layout, degradation: d.degradation, papel: d.papel, ocupacao: d.ocupacao },
    emit: d.emit, tom: d.tom, hora: d.hora, dpsNumero: String(Math.floor(r() * 900) + 100), dpsSerie: "900", codMunicipal: String(Math.floor(r() * 900) + 100),
    expected: {
      emitente: { nome: d.emit.nome, doc: d.emit.doc, municipio: d.emit.municipio, uf: d.emit.uf },
      tomador: { nome: d.tom.nome, doc: d.tom.doc, municipio: d.tom.municipio, uf: d.tom.uf },
      numero: d.numero, chave_acesso: d.layout === "danfse" ? chave(d) : null, competencia: d.competencia, data_emissao: d.data,
      codigo_servico: d.codigo === "-" ? null : d.codigo, descricao: d.descricao, municipio_incidencia: d.layout === "avulsa" ? null : incid, iss_retido: !!d.retido,
      aliquota: d.aliquota, valor_servico: d.valor, descontos: desc, valor_liquido: liquido,
    },
  };
});
