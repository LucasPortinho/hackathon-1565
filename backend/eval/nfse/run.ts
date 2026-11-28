// npx tsx eval/nfse/run.ts --model claude-haiku-5-5 --limit 18 [--ids 01,02] [--concurrency 3] [--tag nome]
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadSetup, EXTRACT_TOOL } from "./adapter.js";
import { FIELDS, mapExtraction, scoreCase, type Field, type Status } from "./score.js";
import type { Expected, Meta } from "./gen/cases.js";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1]! : d; };
const model = arg("model", "claude-haiku-5-5");
const limit = Number(arg("limit", "999"));
const ids = arg("ids", "").split(",").filter(Boolean);
const conc = Number(arg("concurrency", "3"));
const tag = arg("tag", "");
const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
if (!apiKey) throw new Error("ANTHROPIC_API_KEY ausente (backend/.env)");

// Preço por 1M tokens (USD) — ESTIMATIVA, confira na tabela de preços; sobrescreva com PRICE_IN/PRICE_OUT.
const PRICES: Record<string, [number, number]> = { haiku: [1, 5], sonnet: [3, 15], opus: [5, 25] };
const fam = Object.keys(PRICES).find((k) => model.includes(k)) ?? "sonnet";
const [pIn, pOut] = [Number(process.env.PRICE_IN ?? PRICES[fam]![0]), Number(process.env.PRICE_OUT ?? PRICES[fam]![1])];

// O app força a ferramenta (type:"tool") no Haiku. Modelos maiores recusam tool_choice forçado: usa "auto" (+ lembrete no system).
const forced = arg("tool-choice", /haiku/.test(model) ? "tool" : "auto") === "tool";
const TOOL_CHOICE = forced ? { type: "tool", name: EXTRACT_TOOL } : { type: "auto" };

interface Truth { meta: Meta & { image: string }; expected: Expected }
const truths: Truth[] = readdirSync(join(here, "truth")).filter((f) => f.endsWith(".json")).sort()
  .map((f) => JSON.parse(readFileSync(join(here, "truth", f), "utf8")) as Truth)
  .filter((t) => !ids.length || ids.includes(t.meta.id)).slice(0, limit);

const setup = await loadSetup();
const extractTool = setup.tools.find((t) => t.name === EXTRACT_TOOL)!;
const props = new Set(Object.keys((extractTool.input_schema.properties as Record<string, unknown>) ?? {}));
const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 120_000 });

interface Row { id: string; meta: Truth["meta"]; ms: number; inTok: number; outTok: number; error?: string; stop?: string; raw?: unknown; fields?: ReturnType<typeof scoreCase> }
async function one(t: Truth): Promise<Row> {
  const buf = readFileSync(join(here, "images", t.meta.image));
  const mediaType = t.meta.image.endsWith(".png") ? "image/png" : "image/jpeg";
  const user = setup.buildUserContent({ kind: "image", mediaType, base64: buf.toString("base64") });
  const started = Date.now();
  try {
    // Mesmos parâmetros do loop do app (agent/graph.ts, passo 1): todas as tools, extração forçada.
    const r = await client.messages.create({
      model, ...setup.modelOptions(model, setup.maxTokens), system: forced ? setup.system : `${setup.system}\nChame ${EXTRACT_TOOL} agora.`, tools: setup.tools,
      tool_choice: TOOL_CHOICE, messages: [user],
    } as unknown as Anthropic.MessageCreateParamsNonStreaming);
    const tu = r.content.find((b) => b.type === "tool_use" && b.name === EXTRACT_TOOL) as { input: Record<string, unknown> } | undefined;
    const row: Row = { id: t.meta.id, meta: t.meta, ms: Date.now() - started, inTok: r.usage.input_tokens, outTok: r.usage.output_tokens, stop: r.stop_reason ?? undefined };
    if (!tu) return { ...row, error: `sem tool_use (stop=${r.stop_reason})` };
    row.raw = tu.input;
    row.fields = scoreCase(t.expected, mapExtraction(tu.input, props, t.meta.papel));
    return row;
  } catch (e) {
    return { id: t.meta.id, meta: t.meta, ms: Date.now() - started, inTok: 0, outTok: 0, error: String((e as Error).message).slice(0, 300) };
  }
}

const rows: Row[] = [];
const queue = [...truths];
await Promise.all(Array.from({ length: conc }, async () => {
  for (let t; (t = queue.shift()); ) {
    const r = await one(t); rows.push(r);
    const bad = r.fields ? Object.entries(r.fields).filter(([, v]) => v.status === "wrong" || v.status === "missing").map(([k]) => k) : [];
    console.log(`${r.error ? "ERRO " : bad.length ? "falha" : "ok   "} ${t.meta.image} ${(r.ms / 1000).toFixed(1)}s ${r.error ?? bad.join(",")}`);
  }
}));
rows.sort((a, b) => a.id.localeCompare(b.id));

// ---- agregação ----
const supportedFields = FIELDS.filter((f) => rows.some((r) => r.fields && r.fields[f].status !== "NE"));
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : null);
const okRows = rows.filter((r) => r.fields);
const perField = Object.fromEntries(FIELDS.map((f) => {
  const st = okRows.map((r) => r.fields![f].status as Status);
  const ne = st.every((s) => s === "NE");
  const ok = st.filter((s) => s === "ok").length, n = st.filter((s) => s !== "NE").length;
  return [f, { extracted: !ne, n, ok, accuracy: ne ? null : pct(ok, n), missing: st.filter((s) => s === "missing").length, wrong: st.filter((s) => s === "wrong").length }];
}));
function group(key: (r: Row) => string) {
  const out: Record<string, { cases: number; fieldAccuracy: number | null; exactMatch: number | null }> = {};
  for (const k of new Set(okRows.map(key))) {
    const g = okRows.filter((r) => key(r) === k); let ok = 0, n = 0, exact = 0;
    for (const r of g) { const sup = supportedFields.filter((f) => r.fields![f].status !== "NE"); const good = sup.filter((f) => r.fields![f].status === "ok").length; ok += good; n += sup.length; if (good === sup.length) exact++; }
    out[k] = { cases: g.length, fieldAccuracy: pct(ok, n), exactMatch: pct(exact, g.length) };
  }
  return out;
}
const exactSupported = okRows.filter((r) => supportedFields.every((f) => r.fields![f].status === "ok")).length;
const exactAll = okRows.filter((r) => FIELDS.every((f) => r.fields![f].status === "ok")).length;
let totOk = 0, totN = 0; for (const f of supportedFields) { totOk += perField[f]!.ok; totN += perField[f]!.n; }
const lat = rows.map((r) => r.ms).sort((a, b) => a - b);
const inTok = rows.reduce((a, r) => a + r.inTok, 0), outTok = rows.reduce((a, r) => a + r.outTok, 0);
const cost = (inTok * pIn + outTok * pOut) / 1e6;
const failures = okRows.flatMap((r) => FIELDS.filter((f) => r.fields![f].status === "wrong" || r.fields![f].status === "missing")
  .map((f) => ({ image: r.meta.image, field: f, status: r.fields![f].status, expected: r.fields![f].expected, got: r.fields![f].got })));

const summary = {
  model, toolChoice: TOOL_CHOICE.type, date: new Date().toISOString(), cases: rows.length, errors: rows.filter((r) => r.error).length, importSources: setup.source,
  extractionToolProps: [...props], extractedFields: supportedFields, notExtractedFields: FIELDS.filter((f) => !supportedFields.includes(f)),
  overall: { fieldAccuracyExtractedFields: pct(totOk, totN), exactMatchExtractedFields: pct(exactSupported, okRows.length), exactMatchAllFields: pct(exactAll, okRows.length) },
  perField, perDegradation: group((r) => r.meta.degradation), perLayout: group((r) => r.meta.layout), perRole: group((r) => r.meta.papel),
  latencyMs: { mean: Math.round(lat.reduce((a, b) => a + b, 0) / Math.max(lat.length, 1)), p50: lat[Math.floor(lat.length / 2)] ?? 0, max: lat.at(-1) ?? 0 },
  tokens: { input: inTok, output: outTok }, costUsdEstimate: Math.round(cost * 10000) / 10000, pricePerMTokUsd: { in: pIn, out: pOut, note: "estimativa" },
  failures, rows,
};

const md: string[] = [];
md.push(`# Eval NFS-e (imagens) - ${model}${tag ? ` [${tag}]` : ""}`, "", `Data: ${summary.date}. Casos: ${rows.length} (erros de API: ${summary.errors}).`, "",
  `- Acurácia por campo (só campos que o schema extrai): **${summary.overall.fieldAccuracyExtractedFields}%**`,
  `- Exact match (campos extraídos): **${summary.overall.exactMatchExtractedFields}%** | Exact match (todos os ${FIELDS.length} campos): **${summary.overall.exactMatchAllFields}%**`,
  `- Latência: média ${summary.latencyMs.mean} ms, p50 ${summary.latencyMs.p50} ms, máx ${summary.latencyMs.max} ms`,
  `- Tokens: ${inTok} in / ${outTok} out; custo estimado US$ ${summary.costUsdEstimate} (preço assumido US$ ${pIn}/${pOut} por 1M tokens)`,
  `- Campos NÃO extraídos pelo schema atual: ${summary.notExtractedFields.join(", ") || "nenhum"}`, "",
  "## Por campo", "", "| Campo | Extraído? | Acerto | OK/N | Faltou (null) | Errado |", "|---|---|---|---|---|---|",
  ...FIELDS.map((f) => { const p = perField[f]!; return `| ${f} | ${p.extracted ? "sim" : "**não extraído**"} | ${p.accuracy ?? "n/a"}${p.accuracy !== null ? "%" : ""} | ${p.extracted ? `${p.ok}/${p.n}` : "-"} | ${p.missing} | ${p.wrong} |`; }), "");
for (const [title, g] of [["Por degradação", summary.perDegradation], ["Por layout", summary.perLayout], ["Por papel do Rafael", summary.perRole]] as const) {
  md.push(`## ${title}`, "", "| Grupo | Casos | Acerto por campo | Exact match |", "|---|---|---|---|", ...Object.entries(g).map(([k, v]) => `| ${k} | ${v.cases} | ${v.fieldAccuracy}% | ${v.exactMatch}% |`), "");
}
md.push("## Falhas (esperado x obtido)", "", "| Imagem | Campo | Tipo | Esperado | Obtido |", "|---|---|---|---|---|",
  ...failures.map((x) => `| ${x.image} | ${x.field} | ${x.status} | ${JSON.stringify(x.expected)} | ${JSON.stringify(x.got)} |`), "");
if (summary.errors) md.push("## Erros de API", "", ...rows.filter((r) => r.error).map((r) => `- ${r.meta.image}: ${r.error}`), "");

mkdirSync(join(here, "results"), { recursive: true });
const base = join(here, "results", `${model}${tag ? "-" + tag : ""}`);
writeFileSync(`${base}.json`, JSON.stringify(summary, null, 2));
writeFileSync(`${base}.md`, md.join("\n"));
console.log(`\nacerto por campo ${summary.overall.fieldAccuracyExtractedFields}% | exact ${summary.overall.exactMatchExtractedFields}% | US$ ${summary.costUsdEstimate}\n${base}.{json,md}`);
