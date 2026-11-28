// Rotação de imagem no servidor (nota fotografada de lado). PNG: implementação própria (zlib). JPEG: só com `sharp`
// instalado (import opcional); sem ele devolve null e a leitura segue sem girar.
import { deflateSync, inflateSync } from "node:zlib";

export type Rotacao = 90 | 180 | 270;

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Gira um PNG de 8 bits sem entrelaçamento (tons de cinza, RGB, com ou sem alfa). Outros formatos: null. */
export function rotatePng(buf: Buffer, graus: Rotacao): Buffer | null {
  if (buf.length < 33 || !buf.subarray(0, 8).equals(SIG)) return null;
  let w = 0, h = 0, depth = 0, ctype = 0, interlace = 0; const idat: Buffer[] = [];
  for (let o = 8; o + 8 <= buf.length;) {
    const len = buf.readUInt32BE(o); const type = buf.toString("ascii", o + 4, o + 8); const data = buf.subarray(o + 8, o + 8 + len);
    if (type === "IHDR") { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]!; ctype = data[9]!; interlace = data[12]!; }
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    o += 12 + len;
  }
  const channels = ({ 0: 1, 2: 3, 4: 2, 6: 4 } as Record<number, number>)[ctype];
  if (!w || !h || depth !== 8 || interlace !== 0 || !channels || w * h > 40_000_000) return null;
  let raw: Buffer;
  try { raw = inflateSync(Buffer.concat(idat)); } catch { return null; }
  const stride = w * channels;
  if (raw.length < (stride + 1) * h) return null;
  // desfaz os filtros linha a linha
  const px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]!; const src = y * (stride + 1) + 1; const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? px[dst + x - channels]! : 0;
      const b = y > 0 ? px[dst - stride + x]! : 0;
      const c = x >= channels && y > 0 ? px[dst - stride + x - channels]! : 0;
      let v = raw[src + x]!;
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      else if (f !== 0) return null;
      px[dst + x] = v & 0xff;
    }
  }
  const nw = graus === 180 ? w : h, nh = graus === 180 ? h : w;
  const out = Buffer.alloc((nw * channels + 1) * nh); // filtro 0 em todas as linhas
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [nx, ny] = graus === 90 ? [h - 1 - y, x] : graus === 270 ? [y, w - 1 - x] : [w - 1 - x, h - 1 - y];
    const s = (y * w + x) * channels; const d = ny * (nw * channels + 1) + 1 + nx * channels;
    for (let k = 0; k < channels; k++) out[d + k] = px[s + k]!;
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(nw, 0); ihdr.writeUInt32BE(nh, 4); ihdr[8] = 8; ihdr[9] = ctype;
  return Buffer.concat([SIG, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(out)), chunk("IEND", Buffer.alloc(0))]);
}

/** Gira a imagem (base64). `graus` no sentido horário. null = não foi possível girar. */
export async function rotateImageBase64(base64: string, mediaType: "image/jpeg" | "image/png", graus: Rotacao): Promise<string | null> {
  const buf = Buffer.from(base64, "base64");
  if (mediaType === "image/png") return rotatePng(buf, graus)?.toString("base64") ?? null;
  try {
    const lib = "sharp"; // nome em variável: o pacote é opcional e não entra no typecheck
    const sharp = (await import(lib)).default as (b: Buffer) => { rotate(a: number): { toBuffer(): Promise<Buffer> } };
    return (await sharp(buf).rotate(graus).toBuffer()).toString("base64");
  } catch { return null; }
}
