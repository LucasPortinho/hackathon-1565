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
  constructor(private readonly repos: Repositories, private readonly clock: () => Date = () => new Date()) {}

  async login(email: string, password: string): Promise<{ token: string; user: SessionUser; expiresAt: Date }> {
    const user = await this.repos.users.byEmail(normalizeEmail(email));
    const ok = await verifyPassword(password, user?.passwordHash ?? (await this.decoy));
    if (!user || !ok) throw new HttpError(401, "INVALID_CREDENTIALS", "E-mail ou senha não conferem.");
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(this.clock().getTime() + SESSION_DAYS * 86_400_000);
    await this.repos.sessions.insert({ id: sha256(token), userId: user.id, expiresAt });
    await this.repos.sessions.deleteExpired(this.clock());
    return { token, user: toSession(user), expiresAt };
  }

  async userForToken(token: string | undefined): Promise<SessionUser | null> {
    if (!token) return null;
    const session = await this.repos.sessions.active(sha256(token), this.clock());
    if (!session) return null;
    const user = await this.repos.users.byId(session.userId);
    return user ? toSession(user) : null;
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
