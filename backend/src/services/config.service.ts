// Regras editáveis: parâmetros, prompts, CNAEs, termos vedados e fundamentos legais.
// loadRules() monta o snapshot que cada execução usa (determinístico: mesmo banco, mesmo hash).
import type { ToolName } from "../contracts/index.js";
import { PARAM_DEFAULTS, PARAM_NAMES, PARAM_SCHEMAS, type Params } from "../defaults/parameters.js";
import { buildRules } from "../rules/build.js";
import type { LegalBasisEntry, Rules } from "../rules/types.js";
import type { Repositories } from "../repositories/index.js";
import { HttpError, notFound } from "./errors.js";
import { z } from "zod";

const TOOL_NAMES: ToolName[] = ["classify_and_extract_document", "audit_rio_fiscal_compliance", "sync_crm_and_treasury"];

export const cnaeBodySchema = z.object({
  kind: z.enum(["PERMITIDO", "VEDADO"]),
  ocupacao: z.string().min(1),
  itemLc116: z.string().nullable().optional(),
  descricaoServico: z.string().nullable().optional(),
  active: z.boolean().optional(),
});

export class ConfigService {
  constructor(private readonly repos: Repositories) {}

  async loadRules(): Promise<Rules> {
    // As quatro leituras são independentes: em paralelo, uma ida ao banco em vez de quatro.
    const [rows, cnaes, terms, legal] = await Promise.all([this.repos.config.all(), this.repos.cnaes.all(), this.repos.terms.all(), this.repos.legal.all()]);
    const kv = new Map(rows.map((r) => [r.key, r.value]));
    const params = {} as Params;
    for (const name of PARAM_NAMES) {
      const raw = kv.get(`param.${name}`);
      // Parâmetro novo em banco antigo: usa o padrão do código até o seed/PUT gravar a linha.
      if (raw === undefined && name === "modelIdVisao") { (params as unknown as Record<string, unknown>)[name] = PARAM_DEFAULTS[name]; continue; }
      if (raw === undefined) throw new HttpError(500, "CONFIG_MISSING", `Parâmetro ausente no banco: ${name}. Rode o seed.`);
      const parsed = PARAM_SCHEMAS[name].safeParse(raw);
      if (!parsed.success) throw new HttpError(500, "CONFIG_INVALID", `Parâmetro inválido (${name}): ${parsed.error.message}`);
      (params as unknown as Record<string, unknown>)[name] = parsed.data;
    }
    const system = kv.get("prompt.system");
    if (typeof system !== "string") throw new HttpError(500, "CONFIG_MISSING", "prompt.system ausente");
    const tools = {} as Record<ToolName, string>;
    for (const t of TOOL_NAMES) {
      const v = kv.get(`prompt.tool.${t}`);
      if (typeof v !== "string") throw new HttpError(500, "CONFIG_MISSING", `prompt.tool.${t} ausente`);
      tools[t] = v;
    }
    const active = cnaes.filter((c) => c.active);
    const cnaesPermitidos = active
      .filter((c) => c.kind === "PERMITIDO")
      .map((c) => ({ cnae: c.cnae, ocupacao: c.ocupacao, itemLc116: c.itemLc116 ?? "", descricaoServico: c.descricaoServico ?? "" }));
    const cnaesVedados = active.filter((c) => c.kind === "VEDADO").map((c) => c.cnae);
    const palavrasVedadas = terms.filter((t) => t.active).map((t) => t.term);
    const legalBasis: Record<string, LegalBasisEntry> = {};
    for (const l of legal) {
      if (l.active) legalBasis[l.id] = { id: l.id, citacao: l.citacao, texto: l.texto };
    }
    const fundamentos = kv.get("peticao.iss.fundamentos");
    if (!Array.isArray(fundamentos)) throw new HttpError(500, "CONFIG_MISSING", "peticao.iss.fundamentos ausente");

    return buildRules({
      params, cnaesPermitidos, cnaesVedados, palavrasVedadas, legalBasis,
      peticaoIssFundamentos: fundamentos as string[], prompts: { system, tools },
    });
  }

  /** Visão completa para a API de configuração. */
  async listConfig() {
    const rules = await this.loadRules();
    return {
      rulesHash: rules.hash,
      params: rules.params,
      prompts: rules.prompts,
      peticaoIssFundamentos: rules.peticaoIssFundamentos,
      cnaes: await this.repos.cnaes.all(),
      restrictedTerms: await this.repos.terms.all(),
      legalBasis: await this.repos.legal.all(),
    };
  }

  async setParameter(name: string, value: unknown) {
    if (!(PARAM_NAMES as string[]).includes(name)) throw notFound(`Parâmetro desconhecido: ${name}`);
    const parsed = PARAM_SCHEMAS[name as keyof Params].safeParse(value);
    if (!parsed.success) throw new HttpError(400, "BAD_REQUEST", parsed.error.message);
    await this.repos.config.upsert(`param.${name}`, parsed.data);
    return { name, value: parsed.data };
  }

  async setPrompt(which: "system" | ToolName, text: string) {
    if (which !== "system" && !TOOL_NAMES.includes(which)) throw notFound(`Prompt desconhecido: ${which}`);
    const key = which === "system" ? "prompt.system" : `prompt.tool.${which}`;
    await this.repos.config.upsert(key, text);
    // Editado à mão: o seed deixa de sobrescrever os prompts com os do código.
    await this.repos.config.upsert("prompt.personalizado", true, "Prompts editados pelo admin: o seed não sobrescreve");
    return { key, value: text };
  }

  async upsertCnae(cnae: string, body: z.infer<typeof cnaeBodySchema>) {
    if (body.kind === "PERMITIDO" && (!body.itemLc116 || !body.descricaoServico)) {
      throw new HttpError(400, "BAD_REQUEST", "CNAE PERMITIDO exige itemLc116 e descricaoServico");
    }
    const row = {
      cnae, kind: body.kind, ocupacao: body.ocupacao,
      itemLc116: body.itemLc116 ?? null, descricaoServico: body.descricaoServico ?? null, active: body.active ?? true,
    };
    await this.repos.cnaes.upsert(row);
    return row;
  }

  deleteCnae(cnae: string) { return this.repos.cnaes.delete(cnae); }

  async setTerm(term: string, active: boolean) {
    // Desativar continua permitido para qualquer termo, para dar como limpar um valor ruim já gravado.
    if (active && !/^[\p{L}\p{N}][\p{L}\p{N} -]{1,58}[\p{L}\p{N}]$/u.test(term)) {
      throw new HttpError(400, "BAD_REQUEST", "Termo inválido: use letras, números, espaço ou hífen.");
    }
    const row = { term: term.toLowerCase(), active };
    await this.repos.terms.upsert(row);
    return row;
  }

  async setLegal(id: string, body: { citacao: string; texto: string; active?: boolean }) {
    const row = { id, citacao: body.citacao, texto: body.texto, active: body.active ?? true };
    await this.repos.legal.upsert(row);
    return row;
  }

  async setFundamentos(ids: string[]) {
    const legal = await this.repos.legal.all();
    const known = new Set(legal.filter((l) => l.active).map((l) => l.id));
    const unknown = ids.filter((i) => !known.has(i));
    if (unknown.length) throw new HttpError(400, "BAD_REQUEST", `Fundamentos inexistentes ou inativos: ${unknown.join(", ")}`);
    await this.repos.config.upsert("peticao.iss.fundamentos", ids);
    return ids;
  }
}
