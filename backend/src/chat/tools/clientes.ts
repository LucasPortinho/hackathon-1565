// listar_clientes, preparar_cobranca — carteira do ledger (engines/crm). Nada sai do servidor nem é enviado.
import { z } from "zod";
import type { ChatTool, ChatToolResult, FactDraft } from "../types.js";
import { buildCarteira, buildWhatsappCobranca, normalizeName, oldestOpenNota } from "../../engines/crm.js";
import { diffDias } from "../../engines/dates.js";
import { SRC, bloqueioPlano, fail } from "./common.js";

const STATUS_PT = { EM_DIA: "em dia", A_VENCER: "a vencer", ATRASADO: "atrasado" } as const;
const MAX_CLIENTES = 10;

export const listarClientes: ChatTool<Record<string, never>> = {
  name: "listar_clientes",
  description: "Lista os clientes (cadastrados e os que aparecem nas notas), com valores em aberto, atrasados e situação de pagamento.",
  schema: z.object({}).strict(),
  async run(_i, ctx): Promise<ChatToolResult> {
    const notas = ctx.ledger.notas;
    const { clientes } = buildCarteira(ctx.clientes ?? [], notas, ctx.now);
    const abertas = notas.filter((n) => !n.pago);
    const atrasadas = abertas.filter((n) => diffDias(ctx.now, n.vencimento) > 0);
    const facts: FactDraft[] = [
      { tipo: "INT", valor: clientes.filter((c) => c.qtdNotas > 0).length, rotulo: "Número de clientes com notas registradas", fonteId: "LEDGER" },
      ...(ctx.clientes?.length ? [{ tipo: "INT" as const, valor: ctx.clientes.length, rotulo: "Número de clientes cadastrados", fonteId: "MOTOR_CRM" }] : []),
      { tipo: "BRL", valor: abertas.reduce((s, n) => s + n.valor, 0), rotulo: "Total em aberto (todas as notas não pagas)", fonteId: "LEDGER" },
      { tipo: "BRL", valor: atrasadas.reduce((s, n) => s + n.valor, 0), rotulo: "Total vencido e não pago", fonteId: "LEDGER" },
      { tipo: "INT", valor: atrasadas.length, rotulo: "Notas vencidas e não pagas", fonteId: "LEDGER" },
    ];
    const top = clientes.slice(0, MAX_CLIENTES);
    for (const c of top) {
      facts.push({ tipo: "TEXTO", valor: STATUS_PT[c.status], rotulo: `Situação de ${c.nome}`, fonteId: "MOTOR_CRM" });
      if (c.emAberto > 0) facts.push({ tipo: "BRL", valor: c.emAberto, rotulo: `Em aberto de ${c.nome}`, fonteId: "LEDGER" });
      if (c.maiorAtrasoDias > 0) facts.push({ tipo: "INT", valor: c.maiorAtrasoDias, rotulo: `Maior atraso de ${c.nome} (dias)`, fonteId: "MOTOR_CRM" });
    }
    return {
      ok: true, facts, sources: [SRC.ledger(ctx.now), SRC.crm(ctx.now)],
      dados: {
        clientes: top.map((c) => ({ nome: c.nome, tipo: c.tipo, status: c.status, recorrente: c.badge === "Recorrente", cadastrado: c.cadastrado, ...(c.qtdNotas ? {} : { semNotas: true }) })),
        ...(clientes.length > MAX_CLIENTES ? { omitidos: clientes.length - MAX_CLIENTES } : {}),
      },
    };
  },
};

export const prepararCobranca: ChatTool<{ cliente: string }> = {
  name: "preparar_cobranca",
  description: "Prepara (não envia) uma mensagem de cobrança por WhatsApp para a nota em aberto mais antiga do cliente. A pessoa precisa abrir o link e enviar.",
  schema: z.object({ cliente: z.string().trim().min(2).max(120) }).strict(),
  async run({ cliente }, ctx): Promise<ChatToolResult> {
    const bloqueio = bloqueioPlano(ctx, "cobrancaWhatsapp");
    if (bloqueio) return bloqueio;
    const q = normalizeName(cliente);
    const { clientes, keyOf } = buildCarteira(ctx.clientes ?? [], ctx.ledger.notas, ctx.now);
    const exatos = clientes.filter((c) => normalizeName(c.nome) === q);
    const achados = exatos.length ? exatos : clientes.filter((c) => normalizeName(c.nome).includes(q));
    if (achados.length === 0) return fail("Cliente não encontrado nas notas registradas.", { clientes: clientes.map((c) => c.nome) });
    if (achados.length > 1) return fail("Mais de um cliente com esse nome. Pergunte qual deles.", { candidatos: achados.map((c) => c.nome) });
    const c = achados[0];
    const sources = [SRC.ledger(ctx.now), SRC.crm(ctx.now)];
    const nota = oldestOpenNota(ctx.ledger.notas, c.key, keyOf);
    if (!nota) {
      return { ok: true, sources, dados: { cliente: c.nome, mensagem: null },
        facts: [{ tipo: "TEXTO", valor: "sem notas em aberto", rotulo: `Situação de ${c.nome}`, fonteId: "LEDGER" }] };
    }
    const cob = buildWhatsappCobranca({ cliente: { ...c, ultimaNota: c.ultimaNota ?? nota.dataEmissao }, nota, profile: ctx.profile, now: ctx.now });
    const TOM_PT = { LEMBRETE: "lembrete", COBRANCA_FORMAL: "cobrança formal", NOTIFICACAO_EXTRAJUDICIAL: "notificação extrajudicial" } as const;
    return {
      ok: true, sources,
      facts: [
        { tipo: "BRL", valor: nota.valor, rotulo: `Valor da nota em aberto de ${c.nome}`, fonteId: "LEDGER" },
        { tipo: "DATA", valor: nota.vencimento, rotulo: `Vencimento da nota de ${c.nome}`, fonteId: "LEDGER" },
        { tipo: "INT", valor: cob.dias, rotulo: `Dias de atraso da nota de ${c.nome}`, fonteId: "MOTOR_CRM" },
        { tipo: "TEXTO", valor: TOM_PT[cob.tom], rotulo: "Tom da mensagem preparada", fonteId: "MOTOR_CRM" },
      ],
      dados: {
        cliente: c.nome, enviada: false,
        mensagem: cob.texto, waLink: cob.waLink,
        aviso: "A mensagem NÃO foi enviada. Diga que ela está pronta e que a pessoa precisa abrir o link e enviar.",
      },
    };
  },
};
