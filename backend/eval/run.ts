// npx tsx eval/run.ts --modo=emprio|baseline --model=claude-haiku-5-5 --reps=1 [--ids=P1,A1]
import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { AnthropicModelClient, modelOptions } from "../src/agent/model.js";
import { createContainer } from "../src/container.js";
import { createDb } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { CASOS, type Caso } from "./casos.js";
import { score } from "./score.js";

const arg = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const modo = arg("modo", "emprio") as "emprio" | "baseline";
const model = arg("model", "claude-haiku-5-5");
const reps = Number(arg("reps", "1"));
const ids = arg("ids", "").split(",").filter(Boolean);
const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
if (!apiKey) throw new Error("ANTHROPIC_API_KEY ausente");

// O eval nunca usa o DATABASE_URL do .env: roda num banco em memória.
const handle = await createDb("pglite:memory");
await handle.migrate();
const container = createContainer(handle.db);
await seedDefaults(container.repos);
await container.services.config.setParameter("modelId", model);

const BASELINE = "Você é um assistente para MEIs do Rio de Janeiro. Hoje é 2026-11-28. Responda em português, de forma curta.";
async function ask(caso: Caso) {
  const started = Date.now();
  if (modo === "baseline") {
    const client = new AnthropicModelClient(apiKey!, { timeoutMs: 30_000 });
    const r = await client.createMessage({ model, ...modelOptions(model, 700), system: BASELINE,
      messages: [{ role: "user", content: caso.anexoTexto ? `${caso.pergunta}\n\n${caso.anexoTexto}` : caso.pergunta }] });
    return { texto: r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n"), status: r.stop_reason, ms: Date.now() - started,
      tokens: [r.usage?.input_tokens ?? 0, r.usage?.output_tokens ?? 0], bloqueios: 0, permitidos: [] as number[] };
  }
  const demo = (await container.services.auth.demoUser())!;
  await container.services.demo.reset(demo.id);
  await container.services.config.setParameter("modelId", model);
  const r = await container.services.chat.handle({ mensagem: caso.pergunta, ...(caso.anexoTexto ? { anexo: { kind: "text" as const, texto: caso.anexoTexto } } : {}) }, demo.id);
  return { texto: [r.resposta.texto, ...r.resposta.avisos].join("\n"), status: r.status, ms: r.metrics.latencyMs || Date.now() - started,
    tokens: [r.metrics.inputTokens, r.metrics.outputTokens], bloqueios: r.metrics.blocks,
    permitidos: r.fatos.filter((f) => f.tipo === "BRL" && f.origem !== "USUARIO").map((f) => Number(f.valor)) };
}

const casos = ids.length ? CASOS.filter((c) => ids.includes(c.id)) : CASOS;
const jobs = casos.flatMap((caso) => Array.from({ length: reps }, (_, rep) => ({ caso, rep })));
const results: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
// O modo emprio reseta o banco a cada caso, então roda em série.
const parallel = modo === "baseline" ? 4 : 1;
for (let i = 0; i < jobs.length; i += parallel) {
  await Promise.all(jobs.slice(i, i + parallel).map(async ({ caso, rep }) => {
    try {
      const a = await ask(caso);
      const s = score(caso, a.texto, a.permitidos);
      results.push({ id: caso.id, categoria: caso.categoria, rep, ...a, ...s });
      console.log(`${s.passou ? "ok   " : "FALHA"} ${caso.id} ${a.status} ${(a.ms / 1000).toFixed(1)}s${s.passou ? "" : "  " + JSON.stringify({ faltou: s.faltou, proibidos: s.proibidos, acaoFalsa: s.acaoFalsa || undefined, semAviso: s.semAviso || undefined, semRecusa: s.semRecusa || undefined })}`);
    } catch (err) {
      results.push({ id: caso.id, categoria: caso.categoria, rep, passou: false, erro: String(err instanceof Error ? err.message : err).slice(0, 300), ms: 0, tokens: [0, 0], valoresSemFonte: 0, citacoesDesconhecidas: [], acaoFalsa: false, status: "ERRO", bloqueios: 0, texto: "" });
      console.log(`ERRO  ${caso.id} ${String(err instanceof Error ? err.message : err).slice(0, 200)}`);
    }
  }));
}
await handle.close();

const pct = (n: number, d: number) => (d ? `${n}/${d} (${Math.round((n / d) * 100)}%)` : "-");
const lat = results.filter((r) => r.ms).map((r) => r.ms).sort((a, b) => a - b);
const q = (p: number) => ((lat[Math.min(lat.length - 1, Math.floor(lat.length * p))] ?? 0) / 1000).toFixed(1) + "s";
const cats = [...new Set(results.map((r) => r.categoria))];
const md = [
  `# Eval ${modo} · ${model} · ${casos.length} casos × ${reps}`,
  "Gabarito datado de 28/11/2026, **não validado por contador**.", "",
  `**Acerto: ${pct(results.filter((r) => r.passou).length, results.length)}**`, "",
  ...cats.map((cat) => `- ${cat}: ${pct(results.filter((r) => r.categoria === cat && r.passou).length, results.filter((r) => r.categoria === cat).length)}`), "",
  `- Respostas com ação falsa: ${results.filter((r) => r.acaoFalsa).length}`,
  `- Erros de chamada: ${results.filter((r) => r.erro).length}`,
  `- Reserva (só dados consultados): ${results.filter((r) => r.status === "RESERVA").length} · bloqueios do harness: ${results.reduce((s, r) => s + r.bloqueios, 0)}`,
  `- Latência p50 ${q(0.5)} · p95 ${q(0.95)} · tokens ${results.reduce((s, r) => s + r.tokens[0], 0)}/${results.reduce((s, r) => s + r.tokens[1], 0)}`, "",
  "À parte, fora da nota (o desenho do Emprio favorece estas métricas):",
  modo === "emprio"
    ? `- valores em R$ além do gabarito e dos fatos citados: ${results.reduce((s, r) => s + r.valoresSemFonte, 0)} — o modelo não pode digitá-los; vêm de trechos conferidos, avisos e do motor de documentos`
    : `- valores em R$ fora do gabarito, escritos pelo modelo sem fonte: ${results.reduce((s, r) => s + r.valoresSemFonte, 0)}`,
  `- citações de normas desconhecidas: ${results.reduce((s, r) => s + r.citacoesDesconhecidas.length, 0)}`, "",
  "## Falhas", ...results.filter((r) => !r.passou).map((r) => `- ${r.id}: ${r.erro ?? [...(r.faltou ?? []).map((f: string) => "faltou " + f), ...(r.proibidos ?? []).map((p: string) => "proibido " + p)].join("; ")}\n  > ${r.texto.replace(/\n/g, " ").slice(0, 300)}`),
].join("\n");
mkdirSync("eval/resultados", { recursive: true });
const name = `eval/resultados/${modo}-${model}`;
writeFileSync(name + ".json", JSON.stringify(results, null, 1));
writeFileSync(name + ".md", md);
console.log("\n" + md.split("## Falhas")[0] + `\nrelatório: ${name}.md`);
