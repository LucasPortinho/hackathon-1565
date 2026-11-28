// Boas-vindas: a pessoa informa o CNPJ, o Emprio busca os dados públicos e ela confirma. Um MEI por conta.
// O Emprio atende o Rio de Janeiro: CNPJ de outro município não vira perfil (422 FORA_DO_RIO, com os dados).
import type { MeiProfile, TipoAtividadeMei } from "../contracts/index.js";
import type { Repositories } from "../repositories/index.js";
import type { HttpClient } from "../integrations/http.js";
import type { PlanService } from "./plan.service.js";
import type { ProfileService } from "./profile.service.js";
import { lookupCnpj } from "../chat/tools/externos.js";
import { sanitizeExterno } from "../chat/tools/common.js";
import { normalizeName } from "../engines/crm.js";
import { validateCnpj } from "../harness/validators.js";
import { todaySP } from "./clock.js";
import { HttpError, badRequest } from "./errors.js";

export interface CnpjEncontrado {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  cnaePrincipal: { codigo: string; descricao: string | null };
  abertura: string | null;
  municipio: string | null;
  uf: string | null;
  /** Opção pelo SIMEI (MEI) segundo a base pública. null = a base não informou. */
  simei: boolean | null;
  situacao: string | null;
  /** Só para montar o perfil (não faz parte do contrato da tela). */
  bairro?: string | null;
  simeiDesde?: string | null;
}

const fmtCnae = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 5)}/${d.slice(5, 7)}`;
const isoDate = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
const bool = (v: unknown) => (v === true ? true : v === false ? false : null);
const noRio = (c: Pick<CnpjEncontrado, "municipio" | "uf">) => normalizeName(c.municipio ?? "") === "rio de janeiro" && (c.uf ?? "").toUpperCase() === "RJ";

export class OnboardingService {
  constructor(private readonly deps: { repos: Repositories; profile: ProfileService; plans: PlanService; http: HttpClient }) {}

  async needsOnboarding(userId: string): Promise<boolean> {
    if (await this.deps.profile.exists(userId)) return false;
    return !(await this.deps.repos.users.onboardingSkippedAt(userId));
  }

  /** Consulta pública do CNPJ. 400 inválido, 404 não encontrado, 503 bases fora do ar, 422 fora do Rio (com os dados). */
  async lookup(raw: string): Promise<CnpjEncontrado> {
    const cnpj = raw.replace(/\D/g, "");
    if (!/^\d{14}$/.test(cnpj) || !validateCnpj(cnpj)) throw badRequest("CNPJ inválido: confira os 14 números.");
    const r = await lookupCnpj(cnpj, { http: this.deps.http, now: todaySP() });
    if (!r.ok) {
      if (r.notFound) throw new HttpError(404, "CNPJ_NOT_FOUND", "Não achamos esse CNPJ na Receita. Confira os números.");
      throw new HttpError(503, "LOOKUP_UNAVAILABLE", "A consulta de CNPJ não respondeu agora. Tente de novo em instantes.");
    }
    const m = r.m;
    const cnae = String(m.cnae ?? "").replace(/\D/g, "").padStart(7, "0");
    const dados: CnpjEncontrado = {
      cnpj,
      razaoSocial: sanitizeExterno(m.razao) ?? "",
      nomeFantasia: sanitizeExterno(m.fantasia) || null,
      cnaePrincipal: { codigo: /^\d{7}$/.test(cnae) && cnae !== "0000000" ? fmtCnae(cnae) : "", descricao: sanitizeExterno(m.cnaeDesc) },
      abertura: isoDate(m.abertura),
      municipio: sanitizeExterno(m.municipio, 60),
      uf: sanitizeExterno(m.uf, 2),
      simei: bool(m.mei),
      situacao: sanitizeExterno(m.situacao, 40),
      bairro: sanitizeExterno(m.bairro, 80),
      simeiDesde: isoDate(m.dataMei),
    };
    if (!noRio(dados)) {
      throw new HttpError(422, "FORA_DO_RIO", `Por enquanto o Emprio atende só MEIs da cidade do Rio de Janeiro. Este CNPJ é de ${dados.municipio ?? "outro município"}${dados.uf ? `/${dados.uf}` : ""}.`, { dados: publico(dados) });
    }
    return dados;
  }

  /** Confirma: busca o CNPJ de novo no servidor (não confia no navegador) e grava o perfil da conta. */
  async complete(userId: string, input: { cnpj: string; nome?: string; tipoAtividade: TipoAtividadeMei }): Promise<MeiProfile> {
    const d = await this.lookup(input.cnpj);
    if (!d.cnaePrincipal.codigo) throw new HttpError(422, "CNAE_MISSING", "A Receita não informou a atividade principal deste CNPJ. Preencha o perfil em Conta.");
    const user = await this.deps.repos.users.byId(userId);
    const abertura = d.abertura ?? todaySP();
    const antes = await this.deps.repos.profile.get(userId);
    const vazio = (v: string | undefined | null) => !v?.trim();
    // Perfil que já existe: o que a pessoa preencheu (Pix, nome, bairro, tipo…) fica. Do CNPJ vêm só os campos
    // que a Receita define (razão social, CNAE, abertura, município) e o que ainda está vazio.
    const profile: MeiProfile = {
      ...antes,
      nome: input.nome?.trim() || (vazio(antes?.nome) ? user?.nome || d.razaoSocial : antes!.nome),
      nomeEmpresarial: d.razaoSocial || d.nomeFantasia || (vazio(antes?.nomeEmpresarial) ? input.nome || "" : antes!.nomeEmpresarial),
      cnpj: d.cnpj, cnaePrincipal: d.cnaePrincipal.codigo, tipoAtividade: input.tipoAtividade,
      dataAbertura: abertura,
      optanteSimeiDesde: d.simeiDesde ?? (vazio(antes?.optanteSimeiDesde) ? abertura : antes!.optanteSimeiDesde),
      bairro: vazio(antes?.bairro) ? d.bairro ?? "" : antes!.bairro,
      municipio: "Rio de Janeiro", uf: "RJ",
      chavePix: vazio(antes?.chavePix) ? "" : antes!.chavePix,
    };
    await this.deps.profile.update(userId, profile);
    await this.deps.plans.ensureFree(userId).catch(() => undefined);
    return profile;
  }

  async skip(userId: string): Promise<{ ok: true }> {
    await this.deps.repos.users.skipOnboarding(userId, new Date());
    return { ok: true };
  }
}

/** O que a tela recebe (sem os campos internos). */
export function publico(d: CnpjEncontrado): Omit<CnpjEncontrado, "bairro" | "simeiDesde"> {
  const { bairro: _b, simeiDesde: _s, ...rest } = d;
  return rest;
}
