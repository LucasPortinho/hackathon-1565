// Direitos do titular (LGPD): aviso de privacidade, exportação e exclusão da conta, e retenção.
import type { Repositories } from "../repositories/index.js";
import { PRIVACY_NOTICE, PRIVACY_VERSION } from "../defaults/privacidade.js";
import { HttpError } from "./errors.js";

/** Prazos de retenção (SPEC §9 D-3). */
export const RETENCAO = { analiseNaoConfirmadaDias: 90, conversaInativaDias: 365 };

const DAY = 86_400_000;

export class AccountService {
  constructor(private readonly repos: Repositories, private readonly clock: () => Date = () => new Date()) {}

  notice() { return PRIVACY_NOTICE; }

  async acceptPrivacy(userId: string, versao: string) {
    if (versao !== PRIVACY_VERSION) throw new HttpError(409, "PRIVACY_OUTDATED", "O aviso mudou. Leia a versão atual e aceite de novo.");
    const at = this.clock();
    await this.repos.users.setPrivacy(userId, versao, at);
    return { versao, aceitoEm: at.toISOString() };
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
      dasPagos: (await this.repos.das.all(userId)).map(({ userId: _u, ...d }) => d),
      analises: (await this.repos.runs.all(userId)).map(({ userId: _u, ...r }) => r),
      conversas: await Promise.all(conversas.map(async (c) => ({
        ...c, mensagens: (await this.repos.conversations.messages(c.id)).map((m) => ({ papel: m.role, texto: m.text, dados: m.data, criadaEm: m.createdAt })),
      }))),
    };
  }

  /** Apaga a conta e todos os dados dela. Irreversível. */
  async delete(userId: string) {
    await this.repos.conversations.deleteAll(userId);
    await this.repos.runs.clear(userId);
    await this.repos.ledger.clear(userId);
    await this.repos.clientes.clear(userId);
    await this.repos.profile.delete(userId);
    await this.repos.config.deleteUser(userId);
    await this.repos.users.delete(userId); // sessões em cascata
  }

  /** Retenção. Roda no boot e uma vez por dia (server.ts), ou por POST /api/admin/retencao. */
  async purge() {
    const now = this.clock();
    return {
      analises: await this.repos.runs.purgeUnconfirmed(new Date(now.getTime() - RETENCAO.analiseNaoConfirmadaDias * DAY)),
      conversas: await this.repos.conversations.purgeInactive(new Date(now.getTime() - RETENCAO.conversaInativaDias * DAY)),
      sessoes: await this.repos.sessions.deleteExpired(now),
      uso: await this.repos.usage.purgeBefore(new Date(now.getTime() - 7 * DAY).toISOString().slice(0, 10)).then(() => "ok"),
    };
  }
}
