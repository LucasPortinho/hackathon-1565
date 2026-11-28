// Ferramentas da conta: pendências (alertas), registros do ledger, documentos já analisados e propostas de ação.
// Propor ação não executa nada: o código valida o alvo e devolve um botão; a pessoa confirma na interface.
import { z } from "zod";
import type { ChatTool, ChatToolResult, FactDraft } from "../types.js";
import { normalizeName } from "../../engines/crm.js";
import { competenciaValida } from "../../engines/das.js";
import { formatBrl } from "../../engines/treasury.js";
import { MESES_PT } from "../../engines/dates.js";
import { SRC, fail, motor } from "./common.js";

const SEM_CONTA = "Os dados da conta não estão disponíveis agora. Diga isso à pessoa.";
const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const alertasSrc = (now: string) => motor("MOTOR_ALERTAS", "Pendências calculadas pelo Emprio", now);
const docsSrc = (now: string) => motor("DOCUMENTOS", "Documentos já analisados nesta conta", now);

export const verPendencias: ChatTool<Record<string, never>> = {
  name: "ver_pendencias",
  description: "Lista as pendências e alertas da conta hoje: DAS vencido ou a vencer, teto, clientes atrasados, prazos de defesa e declaração anual. Cada item vem como trecho pronto ({{k:ID}}).",
  schema: z.object({}).strict(),
  async run(_i, ctx): Promise<ChatToolResult> {
    if (!ctx.conta) return fail(SEM_CONTA);
    const alertas = ctx.conta.alertas.slice(0, 6);
    return {
      ok: true,
      sources: [alertasSrc(ctx.now), SRC.ledger(ctx.now)],
      facts: [{ tipo: "INT", valor: ctx.conta.alertas.length, rotulo: "Número de pendências hoje", fonteId: "MOTOR_ALERTAS" }],
      canonicos: alertas.map((a, i) => ({ id: `PEND_${i + 1}`, texto: `${a.titulo}. ${a.texto}`, fonteId: "MOTOR_ALERTAS", relevancia: 10 })),
      dados: {
        pendencias: alertas.map((a, i) => ({ trecho: `PEND_${i + 1}`, nivel: a.nivel, acao: a.acao?.tipo ?? null, competencia: a.acao?.tipo === "MARCAR_DAS_PAGO" ? a.acao.competencia : undefined })),
        ...(alertas.length ? {} : { observacao: "Nenhuma pendência hoje." }),
      },
    };
  },
};

const registrosSchema = z.object({
  tipo: z.enum(["notas", "despesas", "todos"]).default("todos"),
  cliente: z.string().trim().min(2).max(120).optional(),
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  so_em_aberto: z.boolean().default(false),
}).strict();

export const consultarRegistros: ChatTool<z.infer<typeof registrosSchema>> = {
  name: "consultar_registros",
  description: "Consulta notas (receitas) e despesas registradas, com filtro por cliente ou fornecedor, mês (AAAA-MM) e em aberto. Devolve o id de cada registro, para usar em preparar_acao.",
  schema: registrosSchema,
  async run(i, ctx): Promise<ChatToolResult> {
    const q = i.cliente ? normalizeName(i.cliente) : null;
    const notas = i.tipo === "despesas" ? [] : ctx.ledger.notas
      .filter((n) => (!q || normalizeName(n.tomadorNome).includes(q)) && (!i.mes || n.dataEmissao.startsWith(i.mes)) && (!i.so_em_aberto || !n.pago));
    const despesas = i.tipo === "notas" || i.so_em_aberto ? [] : ctx.ledger.despesas
      .filter((d) => (!q || normalizeName(d.fornecedorNome).includes(q)) && (!i.mes || d.data.startsWith(i.mes)));
    const recentes = [...notas].sort((a, b) => b.dataEmissao.localeCompare(a.dataEmissao)).slice(0, 8);
    const despRec = [...despesas].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5);
    const facts: FactDraft[] = [];
    if (i.tipo !== "despesas") facts.push(
      { tipo: "INT", valor: notas.length, rotulo: "Notas encontradas", fonteId: "LEDGER" },
      { tipo: "BRL", valor: notas.reduce((s, n) => s + n.valor, 0), rotulo: "Soma das notas encontradas", fonteId: "LEDGER" });
    if (i.tipo !== "notas" && !i.so_em_aberto) facts.push(
      { tipo: "INT", valor: despesas.length, rotulo: "Despesas encontradas", fonteId: "LEDGER" },
      { tipo: "BRL", valor: despesas.reduce((s, d) => s + d.valor, 0), rotulo: "Soma das despesas encontradas", fonteId: "LEDGER" });
    for (const n of recentes) facts.push({ tipo: "BRL", valor: n.valor, rotulo: `Nota de ${n.tomadorNome} em ${dataBr(n.dataEmissao)} (${n.pago ? "paga" : "em aberto"})`, fonteId: "LEDGER" });
    for (const d of despRec) facts.push({ tipo: "BRL", valor: d.valor, rotulo: `Despesa com ${d.fornecedorNome} em ${dataBr(d.data)}`, fonteId: "LEDGER" });
    return {
      ok: true, facts, sources: [SRC.ledger(ctx.now)],
      dados: {
        notas: recentes.map((n) => ({ id: n.id, cliente: n.tomadorNome, pago: n.pago })),
        despesas: despRec.map((d) => ({ id: d.id, fornecedor: d.fornecedorNome })),
        ...(notas.length > recentes.length ? { notasOmitidas: notas.length - recentes.length } : {}),
      },
    };
  },
};

export const buscarDocumentos: ChatTool<{ consulta?: string }> = {
  name: "buscar_documentos",
  description: "Procura documentos que a pessoa já mandou e o Emprio analisou (notas, recibos, notificações, minutas), do mais recente ao mais antigo. Cada um vem como trecho pronto ({{k:ID}}).",
  schema: z.object({ consulta: z.string().trim().max(120).optional() }).strict(),
  async run({ consulta }, ctx): Promise<ChatToolResult> {
    if (!ctx.conta) return fail(SEM_CONTA);
    const termos = consulta ? normalizeName(consulta).split(" ").filter((t) => t.length > 2) : [];
    const docs = ctx.conta.documentos
      .filter((d) => !termos.length || termos.some((t) => normalizeName(d.resumo).includes(t)))
      .slice(0, 5);
    return {
      ok: true, sources: [docsSrc(ctx.now)],
      facts: [{ tipo: "INT", valor: docs.length, rotulo: "Documentos encontrados", fonteId: "DOCUMENTOS" }],
      canonicos: docs.map((d, i) => ({ id: `DOC_${i + 1}`, texto: d.resumo, fonteId: "DOCUMENTOS", relevancia: 10 })),
      dados: { documentos: docs.map((d, i) => ({ trecho: `DOC_${i + 1}`, tipo: d.tipo, confirmado: d.confirmado })) },
    };
  },
};

const acaoSchema = z.object({
  tipo: z.enum(["MARCAR_NOTA_PAGA", "MARCAR_NOTA_ABERTA", "MARCAR_DAS_PAGO", "EXCLUIR_NOTA", "EXCLUIR_DESPESA"]),
  id: z.string().trim().min(1).max(80).optional(),
  competencia: z.string().optional(),
}).strict();

export const prepararAcao: ChatTool<z.infer<typeof acaoSchema>> = {
  name: "preparar_acao",
  description: "Prepara um botão para a pessoa confirmar uma ação: marcar nota como paga ou voltar para em aberto (id da nota), marcar DAS como pago (competencia AAAA-MM) ou excluir nota ou despesa (id). Não executa nada. Use os ids de consultar_registros.",
  schema: acaoSchema,
  async run(i, ctx): Promise<ChatToolResult> {
    const aviso = "A ação NÃO foi feita. Um botão aparece abaixo da resposta: diga que a pessoa precisa confirmar nele.";
    const sources = [SRC.ledger(ctx.now)];
    if (i.tipo === "MARCAR_DAS_PAGO") {
      if (!i.competencia || !competenciaValida(i.competencia)) return fail("Informe a competência no formato AAAA-MM.");
      if (!ctx.conta) return fail(SEM_CONTA);
      const d = ctx.conta.das.find((x) => x.competencia === i.competencia);
      if (!d) return fail("Só dá para marcar DAS do ano atual por aqui. Peça para a pessoa usar Finanças.");
      if (d.situacao === "PAGO") return fail("Esse DAS já está marcado como pago.", { pagoEm: d.pagoEm });
      if (d.situacao === "FUTURO" || d.situacao === "NAO_SE_APLICA") return fail("Esse DAS ainda não pode ser marcado como pago.");
      const mes = MESES_PT[Number(i.competencia.slice(5, 7)) - 1];
      return {
        ok: true, sources: [SRC.tesouraria(ctx.now)], dados: { aviso },
        facts: [{ tipo: "BRL", valor: d.valor, rotulo: `DAS de ${mes}`, fonteId: "MOTOR_TESOURARIA" }, { tipo: "DATA", valor: d.vencimento, rotulo: `Vencimento do DAS de ${mes}`, fonteId: "MOTOR_TESOURARIA" }],
        acao: { tipo: "MARCAR_DAS_PAGO", competencia: i.competencia, rotulo: `Marcar o DAS de ${mes} como pago` },
      };
    }
    if (!i.id) return fail("Informe o id do registro (use consultar_registros).");
    if (i.tipo === "MARCAR_NOTA_PAGA" || i.tipo === "MARCAR_NOTA_ABERTA" || i.tipo === "EXCLUIR_NOTA") {
      const n = ctx.ledger.notas.find((x) => x.id === i.id);
      if (!n) return fail("Nota não encontrada. Use consultar_registros para achar o id.");
      if (i.tipo === "MARCAR_NOTA_PAGA" && n.pago) return fail("Essa nota já está paga.");
      if (i.tipo === "MARCAR_NOTA_ABERTA" && !n.pago) return fail("Essa nota já está em aberto.");
      const desc = `nota de ${formatBrl(n.valor)} de ${n.tomadorNome} (${dataBr(n.dataEmissao)})`;
      return {
        ok: true, sources, dados: { aviso },
        facts: [{ tipo: "BRL", valor: n.valor, rotulo: `Nota de ${n.tomadorNome} em ${dataBr(n.dataEmissao)}`, fonteId: "LEDGER" }],
        acao: i.tipo === "MARCAR_NOTA_PAGA"
          ? { tipo: "MARCAR_NOTA_PAGA", notaId: n.id, rotulo: `Marcar a ${desc} como paga` }
          : i.tipo === "MARCAR_NOTA_ABERTA"
            ? { tipo: "MARCAR_NOTA_ABERTA", notaId: n.id, rotulo: `Voltar a ${desc} para em aberto` }
            : { tipo: "EXCLUIR_REGISTRO", registro: "nota", id: n.id, rotulo: `Excluir a ${desc}` },
      };
    }
    const d = ctx.ledger.despesas.find((x) => x.id === i.id);
    if (!d) return fail("Despesa não encontrada. Use consultar_registros para achar o id.");
    return {
      ok: true, sources, dados: { aviso },
      facts: [{ tipo: "BRL", valor: d.valor, rotulo: `Despesa com ${d.fornecedorNome} em ${dataBr(d.data)}`, fonteId: "LEDGER" }],
      acao: { tipo: "EXCLUIR_REGISTRO", registro: "despesa", id: d.id, rotulo: `Excluir a despesa de ${formatBrl(d.valor)} com ${d.fornecedorNome}` },
    };
  },
};
