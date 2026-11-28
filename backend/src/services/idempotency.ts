// Idempotência dos cadastros feitos a partir de uma proposta do chat: a mesma `chave` devolve o primeiro resultado.
// Em memória (por instância), com validade de 24 h e teto de entradas por conta (as mais antigas saem primeiro).
export class IdempotencyCache {
  private readonly entries = new Map<string, { at: number; value: Promise<unknown> }>();
  constructor(private readonly ttlMs = 24 * 3_600_000, private readonly maxPerUser = 500, private readonly clock: () => number = Date.now) {}

  /** Roda `fn` uma vez por (conta, escopo, chave). Pedidos simultâneos com a mesma chave dividem a mesma execução. Falha não fica guardada. */
  async run<T>(userId: string, scope: string, chave: string | undefined, fn: () => Promise<T>): Promise<T> {
    if (!chave) return fn();
    const key = `${userId}\u0000${scope}\u0000${chave}`;
    const now = this.clock();
    const hit = this.entries.get(key);
    if (hit && now - hit.at < this.ttlMs) return hit.value as Promise<T>;
    this.evict(userId, now);
    const value = fn();
    this.entries.set(key, { at: now, value });
    value.catch(() => { if (this.entries.get(key)?.value === value) this.entries.delete(key); });
    return value;
  }

  private evict(userId: string, now: number) {
    const prefix = userId + "\u0000";
    let mine = 0;
    for (const [k, e] of this.entries) {
      if (now - e.at >= this.ttlMs) this.entries.delete(k);
      else if (k.startsWith(prefix)) mine++;
    }
    // Map guarda a ordem de inserção: os primeiros da conta são os mais antigos.
    for (const k of this.entries.keys()) {
      if (mine < this.maxPerUser) break;
      if (k.startsWith(prefix)) { this.entries.delete(k); mine--; }
    }
  }
}
