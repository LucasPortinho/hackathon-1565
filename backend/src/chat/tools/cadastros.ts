// preparar_cliente, preparar_registro — cadastro de clientes e lançamento/correção de notas e despesas pelo chat.
// Como em preparar_acao, nada é gravado aqui: o código valida os dados e devolve um botão com eles;
// a pessoa confere o texto do botão e confirma, e só então a interface chama a rota REST.
import { createHash } from "node:crypto";
import { z } from "zod";
import type { DespesaRegistrada, ISODate, LedgerDelta, NotaRegistrada } from "../../contracts/index.js";
import type { AcaoChat, ChatTool, ChatToolContext, ChatToolResult, ClienteProposto, DespesaProposta, FactDraft, NotaProposta, SourceRef } from "../types.js";
import { buildCarteira, normalizeName, parseDocumento, type ClienteCarteira } from "../../engines/crm.js";
import { findDuplicate } from "../../engines/duplicates.js";
import { formatBrl } from "../../engines/treasury.js";
import { toCents } from "../../harness/validators.js";
import { SRC, fail, motor } from "./common.js";

const AVISO = "Nada foi salvo. Um botão aparece abaixo da resposta com os dados: diga que a pessoa confere e confirma nele.";
const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** Dados ditos pela pessoa nesta conversa: entram no botão, mas ninguém os conferiu. */
const proposta = (now: ISODate): SourceRef => ({ ...motor("PROPOSTA", "Dados que você informou nesta conversa (confira no botão)", now), confianca: "SECUNDARIA" });

/** Identifica a proposta: a mesma proposta gera a mesma chave (a decisão da pessoa fica lembrada na conversa). */
const chaveDe = (tipo: string, payload: unknown) => createHash("sha256").update(tipo + JSON.stringify(payload)).digest("hex").slice(0, 16);

export function formatDoc(doc: string | null): string {
  if (!doc) return "";
  if (/^\d{11}$/.test(doc)) return `CPF ${doc.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")}`;
  return `CNPJ ${doc.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5")}`;
}

/** AAAA-MM-DD de uma data que existe. */
const isoDate = z.string().refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v + "T00:00:00Z").toISOString().startsWith(v), "data inválida (use AAAA-MM-DD)");

/** Cliente da carteira pelo nome dito: igual, senão contido. Mais de um: pergunta. */
function acharCliente(carteira: ClienteCarteira[], nome: string): { ok: true; c: ClienteCarteira } | { ok: false; r: ChatToolResult } {
  const q = normalizeName(nome);
  const exatos = carteira.filter((c) => normalizeName(c.nome) === q);
  const achados = exatos.length ? exatos : carteira.filter((c) => normalizeName(c.nome).includes(q));
  if (!achados.length) return { ok: false, r: fail("Cliente não encontrado. Use listar_clientes para ver os nomes.", { clientes: carteira.slice(0, 15).map((c) => c.nome) }) };
  if (achados.length > 1) return { ok: false, r: fail("Mais de um cliente com esse nome. Pergunte qual deles.", { candidatos: achados.map((c) => c.nome) }) };
  return { ok: true, c: achados[0] };
}

const carteiraDe = (ctx: ChatToolContext) => buildCarteira(ctx.clientes ?? [], ctx.ledger.notas, ctx.now).clientes;

// ───── preparar_cliente ─────

const clienteSchema = z.object({
  operacao: z.enum(["CRIAR", "EDITAR", "EXCLUIR"]),
  /** Cliente que já existe (EDITAR, EXCLUIR): o nome como a pessoa disse ou como listar_clientes mostrou. */
  cliente: z.string().trim().min(2).max(120).optional(),
  nome: z.string().trim().min(2).max(200).optional(),
  documento: z.string().trim().max(20).optional(),
  telefone: z.string().trim().max(30).regex(/^[0-9()+\-\s]*$/).optional(),
  email: z.email().max(200).optional(),
  observacao: z.string().trim().max(500).optional(),
}).strict();

export const prepararCliente: ChatTool<z.infer<typeof clienteSchema>> = {
  name: "preparar_cliente",
  description: "Prepara um botão para cadastrar um cliente novo (CRIAR, com nome e, se a pessoa disser, CPF ou CNPJ, telefone, e-mail e observação), editar o cadastro de um cliente (EDITAR: cliente = nome atual, mais só os campos que mudam) ou excluir o cadastro (EXCLUIR: cliente = nome). Não salva nada: a pessoa confirma no botão. Use só dados que a pessoa disse.",
  schema: clienteSchema,
  async run(i, ctx): Promise<ChatToolResult> {
    const carteira = carteiraDe(ctx);
    const sources = [SRC.crm(ctx.now), proposta(ctx.now)];
    const doc = i.documento !== undefined ? parseDocumento(i.documento) : null;
    if (doc && !doc.ok) return fail(`${doc.erro} Peça o documento de novo.`);
    const documento = doc?.ok ? doc.documento : undefined;

    if (i.operacao === "CRIAR") {
      if (!i.nome) return fail("Informe o nome do cliente.");
      const repetido = carteira.find((c) => c.cadastrado && (documento ? c.doc === documento : !c.doc && normalizeName(c.nome) === normalizeName(i.nome!)));
      if (repetido) return fail("Esse cliente já está cadastrado. Para mudar os dados, use EDITAR.", { cliente: repetido.nome });
      const cliente: ClienteProposto = { nome: i.nome, documento: documento ?? null, telefone: i.telefone || null, email: i.email?.toLowerCase() ?? null, observacao: i.observacao || null };
      const notas = carteira.find((c) => !c.cadastrado && (documento ? c.doc === documento : normalizeName(c.nome) === normalizeName(i.nome!)));
      return {
        ok: true, sources, dados: { aviso: AVISO, ...(notas ? { jaTemNotas: notas.qtdNotas } : {}) },
        facts: [{ tipo: "TEXTO", valor: cliente.nome, rotulo: "Nome do cliente a cadastrar", fonteId: "PROPOSTA" },
          ...(notas ? [{ tipo: "INT" as const, valor: notas.qtdNotas, rotulo: `Notas já registradas para ${notas.nome}`, fonteId: "MOTOR_CRM" }] : [])],
        acao: { tipo: "CRIAR_CLIENTE", chave: chaveDe("CRIAR_CLIENTE", cliente), cliente, rotulo: `Cadastrar ${cliente.nome}${cliente.documento ? ` (${formatDoc(cliente.documento)})` : ""}` },
      };
    }

    if (!i.cliente) return fail("Informe em cliente o nome do cliente que já existe.");
    const achado = acharCliente(carteira, i.cliente);
    if (!achado.ok) return achado.r;
    const c = achado.c;

    if (i.operacao === "EXCLUIR") {
      if (!c.cadastrado || !c.id) return fail("Esse cliente não tem cadastro: ele só aparece por causa das notas. Para tirá-lo da lista, é preciso excluir as notas dele.", { cliente: c.nome, notas: c.qtdNotas });
      return {
        ok: true, sources, dados: { aviso: AVISO, observacao: "Excluir o cadastro não apaga as notas: elas continuam contando no faturamento." },
        facts: [{ tipo: "INT", valor: c.qtdNotas, rotulo: `Notas de ${c.nome} que continuam registradas`, fonteId: "MOTOR_CRM" }],
        acao: { tipo: "EXCLUIR_CLIENTE", id: c.id, rotulo: `Excluir o cadastro de ${c.nome}` },
      };
    }

    // EDITAR: só os campos que a pessoa mudou.
    const patch: Partial<ClienteProposto> = {};
    if (i.nome && i.nome !== c.nome) patch.nome = i.nome;
    if (documento !== undefined && documento !== c.doc) patch.documento = documento;
    if (i.telefone !== undefined) patch.telefone = i.telefone || null;
    if (i.email !== undefined) patch.email = i.email.toLowerCase();
    if (i.observacao !== undefined) patch.observacao = i.observacao || null;
    if (!Object.keys(patch).length) return fail("Nada para mudar. Pergunte o que a pessoa quer alterar no cadastro.");
    const mudancas = [patch.nome ? `nome para ${patch.nome}` : "", patch.documento ? formatDoc(patch.documento) : "", patch.telefone ? `telefone ${patch.telefone}` : "", patch.email ? `e-mail ${patch.email}` : "", patch.observacao !== undefined ? "observação" : ""].filter(Boolean).join(", ");
    const facts: FactDraft[] = [{ tipo: "TEXTO", valor: c.nome, rotulo: "Cliente a alterar", fonteId: "MOTOR_CRM" }];
    if (!c.cadastrado || !c.id) {
      // Só das notas: editar é cadastrar com os dados novos (as notas passam a seguir o cadastro).
      const cliente: ClienteProposto = { nome: patch.nome ?? c.nome, documento: patch.documento !== undefined ? patch.documento : c.doc, telefone: patch.telefone ?? null, email: patch.email ?? null, observacao: patch.observacao ?? null };
      return {
        ok: true, sources, facts, dados: { aviso: AVISO, observacao: "O cliente ainda não tinha cadastro: o botão cadastra com os dados novos." },
        acao: { tipo: "CRIAR_CLIENTE", chave: chaveDe("CRIAR_CLIENTE", cliente), cliente, rotulo: `Cadastrar ${cliente.nome}${mudancas ? ` (${mudancas})` : ""}` },
      };
    }
    return {
      ok: true, sources, facts, dados: { aviso: AVISO },
      acao: { tipo: "EDITAR_CLIENTE", id: c.id, chave: chaveDe("EDITAR_CLIENTE", { id: c.id, patch }), patch, rotulo: `Alterar o cadastro de ${c.nome}: ${mudancas}` },
    };
  },
};

// ───── preparar_registro ─────

const registroSchema = z.object({
  operacao: z.enum(["CRIAR", "EDITAR"]),
  tipo: z.enum(["NOTA", "DESPESA"]),
  /** EDITAR: id do registro, de consultar_registros. */
  id: z.string().trim().min(1).max(80).optional(),
  valor_reais: z.number().positive().max(1_000_000).optional(),
  /** Data da emissão (nota) ou da compra (despesa). Padrão: hoje. */
  data: isoDate.optional(),
  /** Cliente (nota) ou fornecedor (despesa). */
  nome: z.string().trim().min(2).max(200).optional(),
  documento: z.string().trim().max(20).optional(),
  descricao: z.string().trim().min(2).max(400).optional(),
  /** Só nota: vencimento do pagamento. */
  vencimento: isoDate.optional(),
  /** Só nota: o cliente já pagou. */
  ja_paga: z.boolean().optional(),
}).strict();

type RegistroInput = z.infer<typeof registroSchema>;

export const prepararRegistro: ChatTool<RegistroInput> = {
  name: "preparar_registro",
  description: "Prepara um botão para lançar uma nota que a pessoa JÁ emitiu (tipo NOTA) ou uma despesa (tipo DESPESA), com valor em reais, nome do cliente ou fornecedor, descrição e data; ou para corrigir um registro (EDITAR, com o id de consultar_registros e só os campos que mudam). Não salva nada: a pessoa confirma no botão. Use só dados que a pessoa disse; se faltar valor, nome ou descrição, pergunte.",
  schema: registroSchema,
  async run(i, ctx): Promise<ChatToolResult> {
    const sources = [SRC.ledger(ctx.now), proposta(ctx.now)];
    const doc = i.documento !== undefined ? parseDocumento(i.documento) : null;
    if (doc && !doc.ok) return fail(`${doc.erro} Peça o documento de novo.`);
    const documento = doc?.ok ? doc.documento : undefined;
    const valor = i.valor_reais !== undefined ? toCents(i.valor_reais) : undefined;
    return i.operacao === "CRIAR" ? criar(i, ctx, sources, documento, valor) : editar(i, ctx, sources, documento, valor);
  },
};

function criar(i: RegistroInput, ctx: ChatToolContext, sources: SourceRef[], documento: string | null | undefined, valor: number | undefined): ChatToolResult {
  if (valor === undefined || !i.nome || !i.descricao) {
    return fail(`Faltam dados: ${[valor === undefined ? "valor" : "", !i.nome ? (i.tipo === "NOTA" ? "cliente" : "fornecedor") : "", !i.descricao ? "descrição" : ""].filter(Boolean).join(", ")}. Pergunte à pessoa.`);
  }
  const data = i.data ?? ctx.now;
  if (i.tipo === "DESPESA") {
    const despesa: DespesaProposta = { data, fornecedorNome: i.nome, fornecedorDoc: documento ?? null, descricao: i.descricao, valor };
    const dup = findDuplicate(ctx.ledger, { addNotas: [], addDespesas: [{ ...despesa, id: "nova", runId: null } as DespesaRegistrada] } as unknown as LedgerDelta);
    return {
      ok: true, sources, dados: { aviso: AVISO, ...(dup ? { duplicata: "Já existe uma despesa igual (mesmo fornecedor, valor e data). Pergunte se é outra." } : {}) },
      facts: [
        { tipo: "BRL", valor, rotulo: `Valor da despesa com ${i.nome}`, fonteId: "PROPOSTA" },
        { tipo: "DATA", valor: data, rotulo: "Data da despesa", fonteId: "PROPOSTA" },
      ],
      acao: { tipo: "REGISTRAR_DESPESA", chave: chaveDe("REGISTRAR_DESPESA", despesa), despesa, ...(dup ? { permitirDuplicata: true as const } : {}),
        rotulo: `${dup ? "Registrar mesmo assim a" : "Registrar a"} despesa de ${formatBrl(valor)} com ${i.nome} (${dataBr(data)})` },
    };
  }
  if (i.vencimento && i.vencimento < data) return fail("O vencimento não pode ser antes da emissão. Confira as datas com a pessoa.");
  // Cliente cadastrado com esse nome: a nota segue o cadastro.
  const cad = carteiraDe(ctx).filter((c) => c.cadastrado && normalizeName(c.nome) === normalizeName(i.nome!));
  const cliente = cad.length === 1 ? cad[0] : undefined;
  const nota: NotaProposta = {
    dataEmissao: data, ...(cliente?.id ? { clienteId: cliente.id } : {}),
    tomadorNome: cliente?.nome ?? i.nome, tomadorDoc: cliente ? cliente.doc : documento ?? null,
    descricao: i.descricao, valor, ...(i.vencimento ? { vencimento: i.vencimento } : {}), ...(i.ja_paga ? { pago: true } : {}),
  };
  const candidata = { ...nota, id: "nova", runId: null, tomadorTipo: "DESCONHECIDO", cnae: "", vencimento: nota.vencimento ?? data, pago: !!nota.pago } as NotaRegistrada;
  const dup = findDuplicate(ctx.ledger, { addNotas: [candidata], addDespesas: [] } as unknown as LedgerDelta);
  return {
    ok: true, sources,
    dados: { aviso: AVISO, observacao: "Isto lança uma nota já emitida. Não emite nota nenhuma.", ...(dup ? { duplicata: "Já existe uma nota igual (mesmo cliente, valor e data). Pergunte se é outra." } : {}) },
    facts: [
      { tipo: "BRL", valor, rotulo: `Valor da nota para ${nota.tomadorNome}`, fonteId: "PROPOSTA" },
      { tipo: "DATA", valor: data, rotulo: "Data de emissão da nota", fonteId: "PROPOSTA" },
    ],
    acao: { tipo: "REGISTRAR_NOTA", chave: chaveDe("REGISTRAR_NOTA", nota), nota, ...(dup ? { permitirDuplicata: true as const } : {}),
      rotulo: `${dup ? "Registrar mesmo assim a" : "Registrar a"} nota de ${formatBrl(valor)} para ${nota.tomadorNome} (${dataBr(data)})${nota.pago ? ", já paga" : ""}` },
  };
}

function editar(i: RegistroInput, ctx: ChatToolContext, sources: SourceRef[], documento: string | null | undefined, valor: number | undefined): ChatToolResult {
  if (!i.id) return fail("Informe o id do registro (use consultar_registros).");
  const mudou: string[] = [];
  const patch: Record<string, string | number | null> = {};
  let acao: AcaoChat;
  let fato: FactDraft;
  if (i.tipo === "NOTA") {
    const n = ctx.ledger.notas.find((x) => x.id === i.id);
    if (!n) return fail("Nota não encontrada. Use consultar_registros para achar o id.");
    if (valor !== undefined && valor !== n.valor) { patch.valor = valor; mudou.push(`valor para ${formatBrl(valor)}`); }
    if (i.data && i.data !== n.dataEmissao) { patch.dataEmissao = i.data; mudou.push(`emissão para ${dataBr(i.data)}`); }
    if (i.vencimento && i.vencimento !== n.vencimento) { patch.vencimento = i.vencimento; mudou.push(`vencimento para ${dataBr(i.vencimento)}`); }
    if (i.nome && i.nome !== n.tomadorNome) { patch.tomadorNome = i.nome; mudou.push(`cliente para ${i.nome}`); }
    if (documento !== undefined && documento !== n.tomadorDoc) { patch.tomadorDoc = documento; mudou.push(documento ? formatDoc(documento) : "sem documento"); }
    if (i.descricao && i.descricao !== n.descricao) { patch.descricao = i.descricao; mudou.push("descrição"); }
    if (((patch.vencimento as string) ?? n.vencimento) < ((patch.dataEmissao as string) ?? n.dataEmissao)) return fail("O vencimento não pode ser antes da emissão. Confira as datas com a pessoa.");
    if (!mudou.length) return fail("Nada para mudar. Pergunte o que está errado na nota.");
    fato = { tipo: "BRL", valor: n.valor, rotulo: `Valor atual da nota de ${n.tomadorNome} em ${dataBr(n.dataEmissao)}`, fonteId: "LEDGER" };
    acao = { tipo: "EDITAR_REGISTRO", registro: "nota", id: n.id, chave: chaveDe("EDITAR_NOTA", { id: n.id, patch }), patch,
      rotulo: `Corrigir a nota de ${formatBrl(n.valor)} de ${n.tomadorNome}: ${mudou.join(", ")}` };
  } else {
    const d = ctx.ledger.despesas.find((x) => x.id === i.id);
    if (!d) return fail("Despesa não encontrada. Use consultar_registros para achar o id.");
    if (valor !== undefined && valor !== d.valor) { patch.valor = valor; mudou.push(`valor para ${formatBrl(valor)}`); }
    if (i.data && i.data !== d.data) { patch.data = i.data; mudou.push(`data para ${dataBr(i.data)}`); }
    if (i.nome && i.nome !== d.fornecedorNome) { patch.fornecedorNome = i.nome; mudou.push(`fornecedor para ${i.nome}`); }
    if (documento !== undefined && documento !== d.fornecedorDoc) { patch.fornecedorDoc = documento; mudou.push(documento ? formatDoc(documento) : "sem documento"); }
    if (i.descricao && i.descricao !== d.descricao) { patch.descricao = i.descricao; mudou.push("descrição"); }
    if (!mudou.length) return fail("Nada para mudar. Pergunte o que está errado na despesa.");
    fato = { tipo: "BRL", valor: d.valor, rotulo: `Valor atual da despesa com ${d.fornecedorNome} em ${dataBr(d.data)}`, fonteId: "LEDGER" };
    acao = { tipo: "EDITAR_REGISTRO", registro: "despesa", id: d.id, chave: chaveDe("EDITAR_DESPESA", { id: d.id, patch }), patch,
      rotulo: `Corrigir a despesa de ${formatBrl(d.valor)} com ${d.fornecedorNome}: ${mudou.join(", ")}` };
  }
  const novo: FactDraft[] = valor !== undefined && patch.valor !== undefined ? [{ tipo: "BRL", valor, rotulo: "Valor novo informado", fonteId: "PROPOSTA" }] : [];
  return { ok: true, sources, dados: { aviso: AVISO }, facts: [fato, ...novo], acao };
}
