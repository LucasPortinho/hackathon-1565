// Login por e-mail e senha, com sessão em cookie httpOnly.
// Senha: scrypt com sal aleatório. Sessão: token aleatório no cookie; no banco, só o SHA-256 dele.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";
import type { Repositories } from "../repositories/index.js";
import { HttpError } from "./errors.js";
import { DEMO_USER } from "../defaults/demo.js";

const scrypt = (password: string, salt: Buffer, keylen: number, opts: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) => scryptCb(password, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))));

const PARAMS = { N: 16384, r: 8, p: 1 };
const KEYLEN = 64;
export const SESSION_DAYS = 30;
export const SESSION_COOKIE = "emprio_session";
export const PASSWORD_MIN = 8;
export const RESET_MINUTES = 30;
export const LOGIN_FAIL_MAX = 5;
export const LOGIN_FAIL_WINDOW_MS = 15 * 60_000;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, PARAMS);
  return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const key = await scrypt(password, Buffer.from(salt, "base64"), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export interface SessionUser { id: string; email: string; nome: string; /** Versão do aviso de privacidade aceita; null = ainda não aceitou. */ privacyVersion: string | null }

const toSession = (u: { id: string; email: string; nome: string; privacyVersion?: string | null }): SessionUser =>
  ({ id: u.id, email: u.email, nome: u.nome, privacyVersion: u.privacyVersion ?? null });

export class AuthService {
  // Hash de uma senha qualquer: o login com e-mail inexistente gasta o mesmo tempo que o com senha errada.
  private readonly decoy = hashPassword(randomBytes(12).toString("hex"));
  /** Falhas de login por e-mail (em memória, por instância): LOGIN_FAIL_MAX falhas em LOGIN_FAIL_WINDOW_MS → 429. */
  private readonly failures = new Map<string, number[]>();
  private lastPrune = 0;
  constructor(private readonly repos: Repositories, private readonly clock: () => Date = () => new Date()) {}

  async login(email: string, password: string): Promise<{ token: string; user: SessionUser; expiresAt: Date }> {
    const key = normalizeEmail(email);
    const recentes = this.recentFailures(key);
    if (recentes.length >= LOGIN_FAIL_MAX) throw new HttpError(429, "RATE_LIMITED", "Muitas tentativas com esse e-mail. Espere alguns minutos ou redefina a senha.");
    const user = await this.repos.users.byEmail(key);
    const ok = await verifyPassword(password, user?.passwordHash ?? (await this.decoy));
    if (!user || !ok) {
      this.failures.set(key, [...recentes, this.clock().getTime()]);
      throw new HttpError(401, "INVALID_CREDENTIALS", "E-mail ou senha não conferem.");
    }
    this.failures.delete(key);
    const session = await this.openSession(user.id);
    await this.repos.sessions.deleteExpired(this.clock());
    return { ...session, user: toSession(user) };
  }

  private recentFailures(key: string): number[] {
    const now = this.clock().getTime();
    if (now - this.lastPrune >= 60_000) {
      this.lastPrune = now;
      for (const [k, ts] of this.failures) if (!ts.length || now - ts[ts.length - 1] >= LOGIN_FAIL_WINDOW_MS) this.failures.delete(k);
    }
    const recent = (this.failures.get(key) ?? []).filter((t) => now - t < LOGIN_FAIL_WINDOW_MS);
    if (recent.length) this.failures.set(key, recent); else this.failures.delete(key);
    return recent;
  }

  async userForToken(token: string | undefined): Promise<SessionUser | null> {
    if (!token) return null;
    const session = await this.repos.sessions.active(sha256(token), this.clock());
    if (!session) return null;
    const user = await this.repos.users.byId(session.userId);
    return user ? toSession(user) : null;
  }

  private async openSession(userId: string) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(this.clock().getTime() + SESSION_DAYS * 86_400_000);
    await this.repos.sessions.insert({ id: sha256(token), userId, expiresAt });
    return { token, expiresAt };
  }

  /** Conta nova: sem dados de exemplo. O perfil do MEI vem no passo de boas-vindas (CNPJ). */
  async signup(nome: string, email: string, password: string): Promise<{ token: string; user: SessionUser; expiresAt: Date }> {
    if (password.length < PASSWORD_MIN) throw new HttpError(400, "BAD_REQUEST", `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`);
    const e = normalizeEmail(email);
    if (await this.repos.users.byEmail(e)) throw new HttpError(409, "EMAIL_TAKEN", "Já existe uma conta com esse e-mail. Entre ou recupere a senha.");
    const id = "u_" + randomBytes(6).toString("hex");
    await this.repos.users.insert({ id, email: e, nome: nome.trim(), passwordHash: await hashPassword(password) });
    const user = await this.repos.users.byId(id);
    if (!user) throw new HttpError(409, "EMAIL_TAKEN", "Já existe uma conta com esse e-mail. Entre ou recupere a senha.");
    return { ...(await this.openSession(id)), user: toSession(user) };
  }

  /**
   * Pede nova senha. Sempre responde igual (não revela se o e-mail tem conta). Com conta, devolve o token
   * para o controller montar o link. Sem serviço de e-mail ainda: o link vai para o log do servidor.
   */
  async forgot(email: string): Promise<{ token: string; userId: string } | null> {
    const user = await this.repos.users.byEmail(normalizeEmail(email));
    if (!user) { await this.decoy; return null; }
    const now = this.clock();
    await this.repos.passwordResets.invalidateForUser(user.id, now);
    await this.repos.passwordResets.purgeExpired(now);
    const token = randomBytes(32).toString("base64url");
    await this.repos.passwordResets.insert({ id: sha256(token), userId: user.id, expiresAt: new Date(now.getTime() + RESET_MINUTES * 60_000) });
    return { token, userId: user.id };
  }

  /** Troca a senha com o token do link (uma vez só, até 30 min). Derruba todas as sessões da conta: ela entra de novo. */
  async reset(token: string, password: string): Promise<void> {
    if (password.length < PASSWORD_MIN) throw new HttpError(400, "BAD_REQUEST", `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`);
    const userId = await this.repos.passwordResets.consume(sha256(token), this.clock());
    if (!userId) throw new HttpError(400, "INVALID_TOKEN", "Este link não vale mais. Peça um novo em “Esqueci minha senha”.");
    await this.repos.users.setPassword(userId, await hashPassword(password));
    await this.repos.sessions.deleteForUser(userId);
  }

  /** Confere a senha de quem já está logado (antes de ações irreversíveis, como apagar a conta). */
  async checkPassword(userId: string, password: string): Promise<void> {
    const user = await this.repos.users.byId(userId);
    if (!user || !(await verifyPassword(password, user.passwordHash))) throw new HttpError(403, "INVALID_PASSWORD", "Senha não confere.");
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) await this.repos.sessions.delete(sha256(token));
  }

  /** Conta da demonstração, usada quando o pedido vem só com o token de administração. */
  async demoUser(): Promise<SessionUser | null> {
    const user = await this.repos.users.byEmail(normalizeEmail(DEMO_USER.email));
    return user ? toSession(user) : null;
  }

  /** Usuário da demonstração. Idempotente: não troca a senha de quem já existe. */
  async ensureUser(email: string, nome: string, password: string): Promise<void> {
    const e = normalizeEmail(email);
    if (await this.repos.users.byEmail(e)) return;
    await this.repos.users.insert({ id: "u_" + randomBytes(6).toString("hex"), email: e, nome, passwordHash: await hashPassword(password) });
  }
}
