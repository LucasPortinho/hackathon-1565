// Conta de quem fez o pedido. Definida pelo hook de segurança: sessão de login, ou a conta da demonstração
// quando o pedido vem só com o token de administração (scripts e testes).
import type { FastifyRequest } from "fastify";
import { HttpError } from "../services/errors.js";
import { PRIVACY_VERSION } from "../defaults/privacidade.js";

export function uid(req: FastifyRequest): string {
  if (!req.user) throw new HttpError(401, "UNAUTHENTICATED", "Entre na sua conta para continuar.");
  return req.user.id;
}

/** Data de referência vinda do pedido (?now= ou body.now): só vale com o token de administração (scripts e testes).
 *  Para todo mundo, a data é a de hoje em São Paulo. */
export function nowOverride(req: FastifyRequest, value: string | undefined): string | undefined {
  return req.isAdmin ? value : undefined;
}

/** Antes de mandar mensagem ou documento ao modelo, a pessoa aceita o aviso de privacidade atual (CA-LGPD-5).
 *  Pedido só com o token de administração (scripts, eval) não passa por aqui. */
export function requirePrivacy(req: FastifyRequest): void {
  if (req.isAdmin) return;
  if (req.user?.privacyVersion !== PRIVACY_VERSION) {
    throw new HttpError(403, "PRIVACY_REQUIRED", "Leia e aceite o aviso de privacidade para usar o assistente.");
  }
}
