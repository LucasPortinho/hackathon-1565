import type { MeiProfile } from "../contracts/index.js";
import type { Repositories } from "../repositories/index.js";
import { todaySP } from "./clock.js";

export class ProfileService {
  constructor(private readonly repos: Repositories) {}

  /** O perfil salvo; se a conta ainda não tem (pulou o passo do CNPJ), um perfil vazio, marcado como incompleto. */
  async get(userId: string): Promise<MeiProfile> {
    const p = await this.repos.profile.get(userId);
    if (p) return p;
    const user = await this.repos.users.byId(userId);
    const inicioDoAno = `${todaySP().slice(0, 4)}-01-01`;
    return {
      nome: user?.nome ?? "", nomeEmpresarial: "", cnpj: "", cnaePrincipal: "", tipoAtividade: "SERVICOS",
      dataAbertura: inicioDoAno, optanteSimeiDesde: inicioDoAno, bairro: "", municipio: "Rio de Janeiro", uf: "RJ", chavePix: "", incompleto: true,
    };
  }
  /** Já tem perfil salvo? (o que decide as boas-vindas) */
  async exists(userId: string): Promise<boolean> { return !!(await this.repos.profile.get(userId)); }
  async update(userId: string, p: MeiProfile): Promise<MeiProfile> {
    const { incompleto: _i, ...data } = p;
    await this.repos.profile.upsert(userId, data);
    return data;
  }
}
