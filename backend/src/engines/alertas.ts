// Pendências e alertas preventivos (SPEC Parte II, §7.5 CA-INT-1). Puro: os dados chegam prontos, com `now`.
// Cada alerta tem uma chave estável com o período (ex.: "TETO_ATENCAO_2026"): dispensar vale só para aquele período.
// O texto é do código, com números dos motores; o modelo nunca escreve um alerta.
import type { Cents, ISODate, LimitStatus } from "../contracts/index.js";
import type { ClienteCrm } from "./crm.js";
import type { DasCompetencia } from "./das.js";
import { MESES_PT } from "./dates.js";
import { formatBps, formatBrl } from "./treasury.js";

export type AlertaNivel = "ALTO" | "MEDIO" | "INFO";

export type AlertaAcao =
  | { tipo: "PERGUNTAR"; texto: string; rotulo: string }
  | { tipo: "MARCAR_DAS_PAGO"; competencia: string; rotulo: string }
  | { tipo: "COBRAR"; clienteKey: string; rotulo: string };

export interface Alerta {
  chave: string;
  nivel: AlertaNivel;
  titulo: string;
  texto: string;
  acao: AlertaAcao | null;
  /** Para ordenar: quanto menor, mais urgente. */
  prazoDias: number | null;
}

export interface PrazoDefesa { runId: string; numeroAuto: string | null; dataLimite: ISODate; diasRestantes: number; valor: Cents | null }

const RANK: Record<AlertaNivel, number> = { ALTO: 0, MEDIO: 1, INFO: 2 };
const mesNome = (competencia: string) => MESES_PT[Number(competencia.slice(5, 7)) - 1];
const dataBr = (d: ISODate) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Mês (1..12) em que, no ritmo médio do ano, o acumulado passa do teto. null = não passa neste ano. */
export function mesQueEstoura(limit: LimitStatus, mesAtual: number): number | null {
  if (limit.acumulado >= limit.teto || mesAtual < 1) return null;
  const porMes = limit.acumulado / mesAtual;
  if (porMes <= 0) return null;
  const mes = Math.ceil(limit.teto / porMes);
  return mes <= 12 ? mes : null;
}

export function computeAlertas(p: {
  now: ISODate;
  limite: LimitStatus;
  das: DasCompetencia[];
  clientes: Omit<ClienteCrm, "ultimaNota">[];
  prazos: PrazoDefesa[];
  dispensados: Set<string>;
}): Alerta[] {
  const out: Alerta[] = [];
  const { limite: l, now } = p;
  const ano = l.ano;

  // Teto
  if (l.level === "EXCEDIDO_ACIMA_20" || l.level === "EXCEDIDO_ATE_20") {
    out.push({ chave: `TETO_${l.level}_${ano}`, nivel: "ALTO", titulo: "Você passou do teto do MEI",
      texto: l.mensagem, acao: { tipo: "PERGUNTAR", texto: "Passei do teto do MEI. O que acontece agora?", rotulo: "Entender o que fazer" }, prazoDias: 0 });
  } else if (l.level === "CRITICO" || l.level === "ATENCAO") {
    out.push({ chave: `TETO_${l.level}_${ano}`, nivel: l.level === "CRITICO" ? "ALTO" : "MEDIO",
      titulo: `Você já usou ${formatBps(l.pctBps)} do teto`, texto: `Restam ${formatBrl(l.saldo)} até 31/12. ${l.level === "CRITICO" ? "Planeje as próximas notas antes de emitir." : "Vale planejar as próximas notas."}`,
      acao: { tipo: "PERGUNTAR", texto: "Quanto ainda posso faturar este ano sem passar do teto?", rotulo: "Simular" }, prazoDias: null });
  } else {
    const mes = mesQueEstoura(l, Number(now.slice(5, 7)));
    if (mes && Number(now.slice(0, 4)) === ano) {
      out.push({ chave: `TETO_PROJECAO_${ano}`, nivel: "MEDIO", titulo: `No ritmo atual, você passa do teto em ${MESES_PT[mes - 1]}`,
        texto: `Você faturou ${formatBrl(l.acumulado)} até agora. Se continuar assim, fecha o ano em ${formatBrl(l.projecaoAnual)}, acima de ${formatBrl(l.teto)}.`,
        acao: { tipo: "PERGUNTAR", texto: "Como evitar passar do teto do MEI este ano?", rotulo: "Ver opções" }, prazoDias: null });
    }
  }

  // DAS
  const vencidos = p.das.filter((d) => d.situacao === "VENCIDO");
  if (vencidos.length > 1) {
    const [primeiro, ultimo] = [vencidos[0], vencidos[vencidos.length - 1]];
    out.push({ chave: `DAS_VENCIDOS_${ultimo.competencia}`, nivel: "ALTO", titulo: `${vencidos.length} DAS em atraso (${mesNome(primeiro.competencia)} a ${mesNome(ultimo.competencia)})`,
      texto: "Se já pagou, marque cada mês como pago em Finanças. Se não, gere as guias no PGMEI: elas já vêm com multa e juros.",
      acao: { tipo: "PERGUNTAR", texto: "Tenho DAS atrasados. Como regularizo?", rotulo: "Como regularizar" }, prazoDias: primeiro.diasParaVencer });
  }
  for (const d of p.das) {
    if (d.situacao === "VENCIDO" && vencidos.length === 1) {
      out.push({ chave: `DAS_VENCIDO_${d.competencia}`, nivel: "ALTO", titulo: `DAS de ${mesNome(d.competencia)} em atraso`,
        texto: `Venceu em ${dataBr(d.vencimento)}. Pague pelo PGMEI: a guia nova já vem com multa e juros. Se já pagou, marque como pago.`,
        acao: { tipo: "MARCAR_DAS_PAGO", competencia: d.competencia, rotulo: "Já paguei" }, prazoDias: d.diasParaVencer });
    } else if (d.situacao === "A_VENCER") {
      out.push({ chave: `DAS_A_VENCER_${d.competencia}`, nivel: "MEDIO", titulo: `DAS de ${mesNome(d.competencia)} vence ${d.diasParaVencer === 0 ? "hoje" : `em ${d.diasParaVencer} dia${d.diasParaVencer === 1 ? "" : "s"}`}`,
        texto: `Valor de ${formatBrl(d.valor)}, vencimento em ${dataBr(d.vencimento)} (confira a data na guia, se cair em dia sem expediente).`,
        acao: { tipo: "MARCAR_DAS_PAGO", competencia: d.competencia, rotulo: "Já paguei" }, prazoDias: d.diasParaVencer });
    }
  }

  // Cobranças
  for (const c of p.clientes.filter((x) => x.status === "ATRASADO" && x.maiorAtrasoDias > 15).slice(0, 3)) {
    out.push({ chave: `COBRANCA_${c.key}_${now.slice(0, 7)}`, nivel: "MEDIO", titulo: `${c.nome} está devendo há ${c.maiorAtrasoDias} dias`,
      texto: `${formatBrl(c.emAberto)} em aberto. A mensagem de cobrança fica pronta para você enviar pelo WhatsApp.`,
      acao: { tipo: "COBRAR", clienteKey: c.key, rotulo: "Preparar cobrança" }, prazoDias: -c.maiorAtrasoDias });
  }

  // Prazo de defesa
  for (const d of p.prazos.filter((x) => x.diasRestantes >= 0 && x.diasRestantes <= 7)) {
    out.push({ chave: `PRAZO_DEFESA_${d.runId}`, nivel: "ALTO", titulo: `Prazo da contestação termina ${d.diasRestantes === 0 ? "hoje" : `em ${d.diasRestantes} dia${d.diasRestantes === 1 ? "" : "s"}`}`,
      texto: `Notificação ${d.numeroAuto ?? "sem número"}${d.valor ? `, ${formatBrl(d.valor)}` : ""}. Prazo até ${dataBr(d.dataLimite)}. A minuta está na conversa: revise e protocole.`,
      acao: null, prazoDias: d.diasRestantes });
  }

  // Declaração anual (DASN-SIMEI): 31/05, sobre o ano anterior. Aviso informativo de abril a maio.
  const mes = Number(now.slice(5, 7));
  if (mes === 4 || mes === 5) {
    const anoDecl = Number(now.slice(0, 4)) - 1;
    out.push({ chave: `DASN_${anoDecl}`, nivel: mes === 5 ? "MEDIO" : "INFO", titulo: `Declaração anual de ${anoDecl} vence em 31/05`,
      texto: "A DASN-SIMEI informa quanto você faturou no ano passado. Atrasar gera multa.",
      acao: { tipo: "PERGUNTAR", texto: `Como faço a declaração anual do MEI de ${anoDecl}?`, rotulo: "Como fazer" }, prazoDias: null });
  }

  return out
    .filter((a) => !p.dispensados.has(a.chave))
    .sort((a, b) => RANK[a.nivel] - RANK[b.nivel] || (a.prazoDias ?? 999) - (b.prazoDias ?? 999));
}
