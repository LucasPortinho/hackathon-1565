// Direitos do titular (LGPD): aviso de privacidade, exportação e exclusão da conta, e retenção.
import type { Repositories } from "../repositories/index.js";
import { PRIVACY_NOTICE, PRIVACY_VERSION } from "../defaults/privacidade.js";
import { HttpError, isMissingTable } from "./errors.js";
import type { AnexoService } from "./anexo.service.js";

/** Prazos de retenção (SPEC §9 D-3). */
export const RETENCAO = { analiseNaoConfirmadaDias: 90, conversaInativaDias: 365 };

const DAY = 86_400_000;

export class AccountService {
  constructor(private readonly repos: Repositories, private readonly clock: () => Date = () => new Date(), private readonly anexos?: AnexoService) {}

  notice() { return PRIVACY_NOTICE; }

  async acceptPrivacy(userId: string, versao: string) {
    if (versao !== PRIVACY_VERSION) throw new HttpError(409, "PRIVACY_OUTDATED", "O aviso mudou. Leia a versão atual e aceite de novo.");
    const at = this.clock();
    await this.repos.users.setPrivacy(userId, versao, at);
    return { versao, aceitoEm: at.toISOString() };
  }

  /** Banco ainda sem a tabela uso_ia (antes da migração 0010): sem registros. */
  private async guardedUso<T>(fn: () => Promise<T[]>): Promise<T[]> {
    try { return await fn(); } catch (err) { if ((isMissingTable(err, "uso_ia") || isMissingTable(err, "pacotes_perguntas"))) return []; throw err; }
  }

  /** Tudo o que a conta tem no Emprio, num JSON só. */
  async export(userId: string) {
    const user = await this.repos.users.byId(userId);
    if (!user) throw new HttpError(404, "NOT_FOUND", "Conta não encontrada.");
    const conversas = await this.repos.conversations.list(userId, 10_000);
    return {
      geradoEm: this.clock().toISOString(),
      conta: { id: user.id, email: user.email, nome: user.nome, criadaEm: user.createdAt, privacidade: { versao: user.privacyVersion, aceitoEm: user.privacyAcceptedAt } },
      perfil: (await this.repos.profile.get(userId)) ?? null,
      clientes: (await this.repos.clientes.list(userId)).map(({ userId: _u, ...c }) => c),
      notas: await this.repos.ledger.notas(userId),
      despesas: await this.repos.ledger.despesas(userId),
      assinaturas: (await this.repos.subscriptions.history(userId)).map(({ userId: _u, ...a }) => a),
      usoIa: (await this.guardedUso(() => this.repos.usoIa.all(userId))).map(({ userId: _u, ...u }) => u),
      pacotesPerguntas: (await this.guardedUso(() => this.repos.pacotes.all(userId))).map(({ userId: _u, ...p }) => p),
      dasPagos: (await this.repos.das.all(userId)).map(({ userId: _u, ...d }) => d),
      analises: (await this.repos.runs.all(userId)).map(({ userId: _u, ...r }) => r),
      anexos: (await (this.anexos?.list(userId) ?? this.repos.anexos.list(userId))).map((a) => ({ id: a.id, conversaId: a.conversationId, mensagemId: a.messageId, nome: a.nome, tipo: a.mime, tamanho: a.tamanho, sha256: a.sha256, enviadoEm: a.createdAt, salvo: a.salvo, titulo: a.titulo, categoria: a.categoria, observacao: a.observacao, origem: a.origem })),
      conversas: await Promise.all(conversas.map(async (c) => ({
        ...c, mensagens: (await this.repos.conversations.messages(c.id)).map((m) => ({ papel: m.role, texto: m.text, dados: m.data, criadaEm: m.createdAt })),
      }))),
    };
  }

  /** Apaga a conta e todos os dados dela. Irreversível. */
  async delete(userId: string) {
    await this.anexos?.removeAll(userId);
    await this.repos.conversations.deleteAll(userId);
    await this.repos.runs.clear(userId);
    await this.repos.ledger.clear(userId);
    await this.repos.clientes.clear(userId);
    await this.guardedUso(() => this.repos.usoIa.clear(userId).then(() => []));
    await this.guardedUso(() => this.repos.pacotes.clear(userId).then(() => []));
    await this.repos.profile.delete(userId);
    await this.repos.config.deleteUser(userId);
    await this.repos.users.delete(userId); // sessões em cascata
  }

  /** Retenção. Roda no boot e uma vez por dia (server.ts), ou por POST /api/admin/retencao. */
  async purge() {
    const now = this.clock();
    // Os arquivos das conversas paradas saem antes das conversas (as linhas saem em cascata).
    const paradas = await this.repos.conversations.inactive(new Date(now.getTime() - RETENCAO.conversaInativaDias * DAY));
    for (const c of paradas) await this.anexos?.removeFilesOfConversation(c.userId, c.id);
    return {
      analises: await this.repos.runs.purgeUnconfirmed(new Date(now.getTime() - RETENCAO.analiseNaoConfirmadaDias * DAY)),
      conversas: await this.repos.conversations.purgeInactive(new Date(now.getTime() - RETENCAO.conversaInativaDias * DAY)),
      sessoes: await this.repos.sessions.deleteExpired(now),
      usoIa: await this.guardedUso(() => this.repos.usoIa.purgeBefore(new Date(now.getTime() - 400 * DAY)).then(() => [])).then(() => "ok"),
      uso: await this.repos.usage.purgeBefore(new Date(now.getTime() - 7 * DAY).toISOString().slice(0, 10)).then(() => "ok"),
    };
  }
}
