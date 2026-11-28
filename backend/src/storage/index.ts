// Armazenamento dos arquivos anexados no chat. Três drivers atrás da mesma interface:
// LocalStore (disco, desenvolvimento), VercelBlobStore (produção, plano grátis) e MemoryStore (testes).
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { del, get, list, put } from "@vercel/blob";

export interface FileStore {
  put(key: string, bytes: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<{ bytes: Buffer; contentType: string } | null>;
  del(key: string): Promise<void>;
  /** Apaga tudo cuja chave começa com o prefixo (ex.: `u/<user>/c/<conversa>/`). */
  delPrefix(prefix: string): Promise<void>;
}

/** Chaves são montadas só pelo servidor, mas o driver recusa o que escaparia do diretório mesmo assim. */
function safeKey(key: string): string {
  if (!key || key.startsWith("/") || key.split("/").some((p) => p === ".." || p === "." || p === "")) throw new Error("chave de arquivo inválida");
  return key;
}

export class MemoryStore implements FileStore {
  readonly files = new Map<string, { bytes: Buffer; contentType: string }>();
  async put(key: string, bytes: Buffer, contentType: string) { this.files.set(safeKey(key), { bytes: Buffer.from(bytes), contentType }); }
  async get(key: string) { return this.files.get(safeKey(key)) ?? null; }
  async del(key: string) { this.files.delete(key); }
  async delPrefix(prefix: string) { for (const k of [...this.files.keys()]) if (k.startsWith(prefix)) this.files.delete(k); }
}

/** Disco local. O tipo do arquivo fica num `.type` ao lado do conteúdo. */
export class LocalStore implements FileStore {
  private readonly root: string;
  constructor(dir: string) { this.root = resolve(dir); }
  private path(key: string) {
    const p = resolve(this.root, safeKey(key));
    if (!p.startsWith(this.root + sep)) throw new Error("chave de arquivo inválida");
    return p;
  }
  async put(key: string, bytes: Buffer, contentType: string) {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, bytes);
    await writeFile(p + ".type", contentType);
  }
  async get(key: string) {
    const p = this.path(key);
    try {
      const bytes = await readFile(p);
      const contentType = await readFile(p + ".type", "utf8").catch(() => "application/octet-stream");
      return { bytes, contentType };
    } catch (err) {
      if ((err as { code?: string }).code === "ENOENT") return null;
      throw err;
    }
  }
  async del(key: string) { const p = this.path(key); await rm(p, { force: true }); await rm(p + ".type", { force: true }); }
  async delPrefix(prefix: string) { await rm(this.path(prefix.replace(/\/$/, "")), { recursive: true, force: true }); }
}

/** Vercel Blob em loja privada: só o servidor (com o token) lê; a URL do blob nunca vai ao cliente. */
export class VercelBlobStore implements FileStore {
  constructor(private readonly token?: string) {}
  private opts() { return { access: "private" as const, token: this.token }; }
  async put(key: string, bytes: Buffer, contentType: string) {
    await put(safeKey(key), bytes, { ...this.opts(), contentType, addRandomSuffix: false, allowOverwrite: true });
  }
  async get(key: string) {
    const r = await get(safeKey(key), this.opts()).catch((err: unknown) => {
      if (err instanceof Error && /not.?found/i.test(err.name + err.message)) return null;
      throw err;
    });
    if (!r || r.statusCode !== 200) return null;
    return { bytes: Buffer.from(await new Response(r.stream).arrayBuffer()), contentType: r.blob.contentType };
  }
  async del(key: string) { await del(safeKey(key), { token: this.token }); }
  async delPrefix(prefix: string) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, token: this.token });
      if (page.blobs.length) await del(page.blobs.map((b) => b.url), { token: this.token });
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }
}

/** STORAGE_DRIVER=local|vercel-blob. Sem ele: vercel-blob se houver BLOB_READ_WRITE_TOKEN, senão local. */
export function createStoreFromEnv(env: NodeJS.ProcessEnv = process.env): FileStore {
  const token = env.BLOB_READ_WRITE_TOKEN?.trim();
  const driver = env.STORAGE_DRIVER?.trim() || (token ? "vercel-blob" : "local");
  if (driver === "vercel-blob") {
    if (!token) throw new Error("STORAGE_DRIVER=vercel-blob exige BLOB_READ_WRITE_TOKEN");
    return new VercelBlobStore(token);
  }
  if (driver === "local") return new LocalStore(env.UPLOADS_DIR?.trim() || join(process.cwd(), ".data-uploads"));
  throw new Error(`STORAGE_DRIVER desconhecido: ${driver}`);
}
