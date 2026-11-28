// Gera imagens + gabaritos. Uso: npx tsx eval/nfse/generate.ts   (Chrome instalado; playwright-core vem do scratchpad ou de PLAYWRIGHT_CORE)
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CASES, type Case } from "./gen/cases.js";
import { renderHtml } from "./gen/html.js";

const here = dirname(fileURLToPath(import.meta.url));
const PW = process.env.PLAYWRIGHT_CORE ?? "/private/tmp/claude-501/-Users-antoniovita-dev-emprio/671a7d78-b48e-48fb-9834-242c2ff9ffa9/scratchpad/pw/node_modules/playwright-core/index.mjs";
const { chromium } = await import(PW.startsWith("/") ? pathToFileURL(PW).href : PW);
const imgDir = join(here, "images"), truthDir = join(here, "truth");
mkdirSync(imgDir, { recursive: true }); mkdirSync(truthDir, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function shotClean(c: Case): Promise<{ png: Buffer; w: number; h: number }> {
  const w = 794, h = c.meta.layout === "avulsa" ? 640 : c.meta.layout === "carioca" ? 800 : 1123;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); await p.setContent(renderHtml(c)); await p.waitForTimeout(150);
  const png = await p.screenshot({ type: "png" }); await ctx.close(); return { png, w, h };
}

async function degrade(c: Case, png: Buffer, w: number, h: number): Promise<{ buf: Buffer; ext: "png" | "jpg" }> {
  const d = c.meta.degradation, src = `data:image/png;base64,${png.toString("base64")}`;
  if (d === "clean") return { buf: png, ext: "png" };
  const shot = async (vw: number, vh: number, html: string, jpeg?: number) => {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); await p.setContent(`<!doctype html><style>*{margin:0;padding:0}body{overflow:hidden}</style>${html}`); await p.waitForTimeout(250);
    const buf = await p.screenshot(jpeg ? { type: "jpeg", quality: jpeg } : { type: "png" }); await ctx.close(); return buf;
  };
  const n = Number(c.meta.id);
  if (d === "phone") {
    const rot = [-6, 4, 7, -3.5][n % 4], W = 1500, H = Math.round(h * 1.0 + 520);
    const iw = 1000, ih = Math.round(iw * h / w);
    const html = `<div style="width:${W}px;height:${Math.max(H, ih + 420)}px;position:relative;background:radial-gradient(circle at 20% 15%,#6b5a46,#2c241c);overflow:hidden">
      <div style="position:absolute;left:${(W - iw) / 2}px;top:210px;width:${iw}px;height:${ih}px;transform:perspective(1100px) rotateX(7deg) rotateY(${n % 2 ? -7 : 7}deg) rotate(${rot}deg);transform-origin:center;box-shadow:0 30px 60px rgba(0,0,0,.55);filter:contrast(.92) brightness(.97) saturate(.9)">
        <img src="${src}" style="width:100%;height:100%;display:block">
        <div style="position:absolute;inset:0;background:linear-gradient(${n % 2 ? 115 : 70}deg,rgba(0,0,0,.42) 0%,rgba(0,0,0,.05) 45%,rgba(255,244,220,.28) 100%);mix-blend-mode:multiply"></div>
        <div style="position:absolute;inset:0;background:radial-gradient(ellipse at 80% 18%,rgba(255,255,255,.42),transparent 38%)"></div></div></div>`;
    return { buf: await shot(W, Math.max(H, ih + 420), html, 60), ext: "jpg" };
  }
  if (d === "lowres") {
    const scale = 900 / Math.max(w, h), vw = Math.round(w * scale), vh = Math.round(h * scale);
    return { buf: await shot(vw, vh, `<img src="${src}" style="width:${vw}px;height:${vh}px;display:block">`, 70), ext: "jpg" };
  }
  if (d === "blur") {
    const top = Math.round(h * 0.34), bh = Math.round(h * 0.26);
    const html = `<div style="position:relative;width:${w}px;height:${h}px"><img src="${src}" style="width:${w}px;height:${h}px;display:block"><div style="position:absolute;left:0;right:0;top:${top}px;height:${bh}px;backdrop-filter:blur(1.7px);-webkit-backdrop-filter:blur(1.7px)"></div></div>`;
    return { buf: await shot(w, h, html), ext: "png" };
  }
  if (d === "rot90") {
    const html = `<div style="width:${h}px;height:${w}px;position:relative;overflow:hidden"><img src="${src}" style="position:absolute;width:${w}px;height:${h}px;left:${(h - w) / 2 + (w - h) / 2 + (h - w) / 2 * 0}px;top:0;transform-origin:0 0;transform:translate(${h}px,0) rotate(90deg)"></div>`;
    return { buf: await shot(h, w, html), ext: "png" };
  }
  // crop: perde ~2% das bordas (margens e filetes), conteúdo preservado.
  const mx = 22, my = c.meta.layout === "avulsa" ? 22 : 16;
  const html = `<img src="${src}" style="position:absolute;left:${-mx}px;top:${-my}px;width:${w}px;height:${h}px">`;
  return { buf: await shot(w - 2 * mx, h - 2 * my, html), ext: "png" };
}

for (const c of CASES) {
  const { png, w, h } = await shotClean(c);
  const { buf, ext } = await degrade(c, png, w, h);
  const file = `${c.meta.id}-${c.meta.layout}-${c.meta.degradation}.${ext}`;
  writeFileSync(join(imgDir, file), buf);
  writeFileSync(join(truthDir, `${c.meta.id}.json`), JSON.stringify({ meta: { ...c.meta, image: file }, expected: c.expected }, null, 2) + "\n");
  console.log(file, (buf.length / 1024).toFixed(0) + " KB");
}
await browser.close();
void readFileSync;
