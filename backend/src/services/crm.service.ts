// CRM anti-calote: carteira derivada das notas e cobrança WhatsApp.
import { aggregateClients, buildWhatsappCobranca, oldestOpenNota } from "../engines/crm.js";
import type { ProfileService } from "./profile.service.js";
import type { LedgerService } from "./ledger.service.js";
import { HttpError, notFound } from "./errors.js";

export class CrmService {
  constructor(private readonly deps: { ledger: LedgerService; profile: ProfileService }) {}

  async clients(now: string) {
    const snap = await this.deps.ledger.snapshot(Number(now.slice(0, 4)));
    return aggregateClients(snap.notas, now);
  }

  async cobranca(key: string, now: string) {
    const snap = await this.deps.ledger.snapshot(Number(now.slice(0, 4)));
    const cliente = aggregateClients(snap.notas, now).find((c) => c.key === key);
    if (!cliente) throw notFound(`Cliente não encontrado: ${key}`);
    const nota = oldestOpenNota(snap.notas, key);
    if (!nota) throw new HttpError(409, "NO_OPEN_NOTA", "Cliente sem notas em aberto");
    const profile = await this.deps.profile.get();
    return { cliente, nota, ...buildWhatsappCobranca({ cliente, nota, profile, now }) };
  }
}
