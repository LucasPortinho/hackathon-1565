// CRM anti-calote: carteira (cadastros + clientes das notas), cadastro de clientes e cobrança WhatsApp.
import { randomBytes } from "node:crypto";
import { buildCarteira, buildWhatsappCobranca, cadastroKey, normalizeName, oldestOpenNota, parseDocumento, type ClienteCadastro, type ClienteCarteira } from "../engines/crm.js";
import type { Repositories } from "../repositories/index.js";
import type { ClienteRow } from "../repositories/data.repo.js";
import type { ProfileService } from "./profile.service.js";
import type { LedgerService } from "./ledger.service.js";
import { HttpError, badRequest, isMissingTable, isUniqueViolation, notFound } from "./errors.js";

/** O que a pessoa (ou o botão do chat) manda para criar ou editar um cliente. */
export interface ClienteInput {
  nome: string;
  documento?: string | null;
  telefone?: string | null;
  email?: string | null;
  observacao?: string | null;
}

const toCadastro = (r: ClienteRow): ClienteCadastro =>
  ({ id: r.id, nome: r.nome, documento: r.documento, tipo: r.tipo, telefone: r.telefone, email: r.email, observacao: r.observacao });
const blank = (v: string | null | undefined) => (v?.trim() ? v.trim() : null);

/** Duas requisições ao mesmo tempo passam pela checagem e a segunda bate no índice único: vira 409, não 500. */
const duplicado = (err: unknown) => isUniqueViolation(err) ? new HttpError(409, "CLIENTE_DUPLICADO", "Já existe um cliente cadastrado com esse documento.") : err;

export class CrmService {
  constructor(private readonly deps: { ledger: LedgerService; profile: ProfileService; repos: Repositories }) {}

  /**
   * Cadastros da conta. Banco ainda sem a migração 0007 (tabela "clientes"): a carteira continua só com as notas,
   * para o painel e os alertas não pararem. Criar, editar e excluir falham até a migração rodar.
   */
  async cadastros(userId: string): Promise<ClienteCadastro[]> {
    try {
      return (await this.deps.repos.clientes.list(userId)).map(toCadastro);
    } catch (err) {
      if (!isMissingTable(err, "clientes")) throw err;
      console.warn("crm: tabela clientes ausente (rode a migração 0007); usando só as notas.");
      return [];
    }
  }

  private async carteira(userId: string, now: string) {
    const snap = await this.deps.ledger.snapshot(userId, Number(now.slice(0, 4)));
    return { snap, ...buildCarteira(await this.cadastros(userId), snap.notas, now) };
  }

  async clients(userId: string, now: string): Promise<ClienteCarteira[]> {
    return (await this.carteira(userId, now)).clientes;
  }

  async cobranca(userId: string, key: string, now: string) {
    const { snap, clientes, keyOf } = await this.carteira(userId, now);
    const cliente = clientes.find((c) => c.key === key);
    if (!cliente) throw notFound(`Cliente não encontrado: ${key}`);
    const nota = oldestOpenNota(snap.notas, key, keyOf);
    if (!nota) throw new HttpError(409, "NO_OPEN_NOTA", "Cliente sem notas em aberto");
    const profile = await this.deps.profile.get(userId);
    return { cliente, nota, ...buildWhatsappCobranca({ cliente: { ...cliente, ultimaNota: cliente.ultimaNota ?? nota.dataEmissao }, nota, profile, now }) };
  }

  /** Valida e normaliza os campos. Documento: CPF ou CNPJ válido; o tipo (PF/PJ) sai dele. */
  private fields(input: ClienteInput) {
    const doc = parseDocumento(input.documento);
    if (!doc.ok) throw badRequest(doc.erro);
    return {
      nome: input.nome.trim(), documento: doc.documento, tipo: doc.tipo,
      telefone: blank(input.telefone), email: blank(input.email)?.toLowerCase() ?? null, observacao: blank(input.observacao),
    };
  }

  /** Mesmo documento, ou mesmo nome sem documento: seria o mesmo cliente duas vezes. */
  private async assertUnique(userId: string, f: { nome: string; documento: string | null }, exceptId?: string) {
    const all = await this.deps.repos.clientes.list(userId);
    const outro = all.find((c) => c.id !== exceptId && (f.documento ? c.documento === f.documento : !c.documento && normalizeName(c.nome) === normalizeName(f.nome)));
    if (outro) throw new HttpError(409, "CLIENTE_DUPLICADO", `Já existe um cliente cadastrado ${f.documento ? "com esse documento" : "com esse nome"}: ${outro.nome}.`);
  }

  async createClient(userId: string, input: ClienteInput, now: string): Promise<ClienteCarteira> {
    const f = this.fields(input);
    await this.assertUnique(userId, f);
    const row = await this.deps.repos.clientes.insert(userId, "cl_" + randomBytes(8).toString("hex"), f).catch((err) => { throw duplicado(err); });
    return (await this.clients(userId, now)).find((c) => c.id === row.id)!;
  }

  /**
   * Edita o cadastro. Se o nome ou o documento mudarem, as notas desse cliente passam a mostrar os dados novos,
   * para continuarem ligadas a ele.
   */
  async updateClient(userId: string, id: string, patch: Partial<ClienteInput>, now: string): Promise<ClienteCarteira> {
    const atual = await this.deps.repos.clientes.get(userId, id);
    if (!atual) throw notFound("Cliente não encontrado.");
    const f = this.fields({
      nome: patch.nome ?? atual.nome,
      documento: patch.documento !== undefined ? patch.documento : atual.documento,
      telefone: patch.telefone !== undefined ? patch.telefone : atual.telefone,
      email: patch.email !== undefined ? patch.email : atual.email,
      observacao: patch.observacao !== undefined ? patch.observacao : atual.observacao,
    });
    await this.assertUnique(userId, f, id);
    const antes = await this.carteira(userId, now);
    const notasDele = antes.snap.notas.filter((n) => antes.keyOf(n) === cadastroKey(atual)).map((n) => n.id);
    await this.deps.repos.clientes.update(userId, id, f).catch((err) => { throw duplicado(err); });
    if (f.nome !== atual.nome || f.documento !== atual.documento) {
      await this.deps.repos.ledger.updateTomador(userId, notasDele, { tomadorNome: f.nome, tomadorDoc: f.documento, tomadorTipo: f.tipo });
    }
    return (await this.clients(userId, now)).find((c) => c.id === id)!;
  }

  /** Apaga só o cadastro. As notas continuam no faturamento (contam para o teto); o cliente volta a aparecer como "só das notas". */
  async deleteClient(userId: string, id: string, now: string): Promise<{ ok: true; notasMantidas: number }> {
    const atual = await this.deps.repos.clientes.get(userId, id);
    if (!atual) throw notFound("Cliente não encontrado.");
    const notasMantidas = (await this.clients(userId, now)).find((c) => c.id === id)?.qtdNotas ?? 0;
    await this.deps.repos.clientes.delete(userId, id);
    return { ok: true, notasMantidas };
  }
}
