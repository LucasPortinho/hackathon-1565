// DAS por competência e alertas preventivos da conta (SPEC Parte II, §7.5). Os cálculos ficam nos motores puros.
import type { Repositories } from "../repositories/index.js";
import type { ConfigService } from "./config.service.js";
import type { CrmService } from "./crm.service.js";
import type { ProfileService } from "./profile.service.js";
import type { TreasuryService } from "./treasury.service.js";
import { competenciaValida, situacaoDas } from "../engines/das.js";
import { computeAlertas, type PrazoDefesa } from "../engines/alertas.js";
import { dasMensal } from "../engines/treasury.js";
import { diffDias } from "../engines/dates.js";
import { HttpError } from "./errors.js";

export class PendenciasService {
  constructor(private readonly deps: { repos: Repositories; config: ConfigService; profile: ProfileService; treasury: TreasuryService; crm: CrmService }) {}

  async das(userId: string, now: string, ano = Number(now.slice(0, 4))) {
    const [profile, rules, pagos] = await Promise.all([this.deps.profile.get(userId), this.deps.config.loadRules(), this.deps.repos.das.list(userId, ano)]);
    const meses = situacaoDas({ ano, now, dataAbertura: profile.dataAbertura, pagos, valor: dasMensal(profile.tipoAtividade, rules.params) });
    // Sem CNPJ informado (pulou as boas-vindas), não dá para saber desde quando há DAS: nada aparece como atrasado.
    return profile.incompleto ? meses.map((d) => ({ ...d, situacao: "NAO_SE_APLICA" as const })) : meses;
  }

  async marcarDas(userId: string, competencia: string, now: string, pagoEm?: string) {
    if (!competenciaValida(competencia)) throw new HttpError(400, "BAD_REQUEST", "Competência no formato AAAA-MM.");
    if (competencia > now.slice(0, 7)) throw new HttpError(400, "BAD_REQUEST", "Essa competência ainda não começou.");
    const data = pagoEm ?? now;
    if (data > now) throw new HttpError(400, "BAD_REQUEST", "A data do pagamento não pode estar no futuro.");
    const [profile, rules] = await Promise.all([this.deps.profile.get(userId), this.deps.config.loadRules()]);
    await this.deps.repos.das.mark(userId, competencia, data, dasMensal(profile.tipoAtividade, rules.params));
    return (await this.das(userId, now, Number(competencia.slice(0, 4)))).find((d) => d.competencia === competencia)!;
  }

  async desmarcarDas(userId: string, competencia: string, now: string) {
    if (!competenciaValida(competencia)) throw new HttpError(400, "BAD_REQUEST", "Competência no formato AAAA-MM.");
    await this.deps.repos.das.unmark(userId, competencia);
    return (await this.das(userId, now, Number(competencia.slice(0, 4)))).find((d) => d.competencia === competencia)!;
  }

  /** Prazos de contestação das minutas geradas, recalculados para hoje. */
  private async prazos(userId: string, now: string): Promise<PrazoDefesa[]> {
    const out: PrazoDefesa[] = [];
    for (const r of await this.deps.repos.runs.all(userId)) {
      const d = r.deliverable;
      if (d?.kind !== "PETICAO_ADMINISTRATIVA" || !d.peticao.prazo.dataLimite) continue;
      out.push({ runId: r.id, numeroAuto: d.peticao.numeroAuto, dataLimite: d.peticao.prazo.dataLimite, diasRestantes: diffDias(d.peticao.prazo.dataLimite, now), valor: d.peticao.valorContestado });
    }
    return out;
  }

  async alertas(userId: string, now: string) {
    // Dezembro: o DAS de dezembro vence em janeiro; em janeiro, o de dezembro do ano anterior também conta.
    const ano = Number(now.slice(0, 4));
    const janeiro = now.slice(5, 7) === "01";
    // Tudo em paralelo: cada leitura é uma ida ao banco.
    const [dasAnterior, dasAno, limite, clientes, prazos, dispensados] = await Promise.all([
      janeiro ? this.das(userId, now, ano - 1) : Promise.resolve([] as Awaited<ReturnType<PendenciasService["das"]>>),
      this.das(userId, now, ano),
      this.deps.treasury.limit(userId, now), this.deps.crm.clients(userId, now), this.prazos(userId, now), this.deps.repos.alertas.dispensados(userId),
    ]);
    const das = [...dasAnterior.filter((d) => d.competencia.endsWith("-12")), ...dasAno];
    return computeAlertas({ now, limite, das, clientes, prazos, dispensados });
  }

  async dispensar(userId: string, chave: string) {
    if (!/^[A-Za-z0-9_:-]{3,120}$/.test(chave)) throw new HttpError(400, "BAD_REQUEST", "Chave de alerta inválida.");
    await this.deps.repos.alertas.dismiss(userId, chave);
  }
}
