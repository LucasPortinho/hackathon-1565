async function request(url, options) {
  let res;
  try {
    res = await fetch(url, options);
  } catch {
    throw Object.assign(new Error("Sem conexão. Confira a internet e tente de novo."), { code: "OFFLINE" });
  }
  const body = await res.json().catch(() => null);
  // Sessão ausente ou vencida: volta para a tela de entrar (menos no próprio login).
  if (res.status === 401 && body?.error === "UNAUTHENTICATED" && typeof window !== "undefined" && !url.endsWith("/auth/login") && !["/entrar", "/criar-conta", "/esqueci-senha", "/redefinir-senha"].includes(window.location.pathname)) {
    window.location.assign("/entrar");
  }
  if (!res.ok || !body) {
    const message = body?.error === "CHAT_UNAVAILABLE" ? "O assistente está indisponível no momento. Tente de novo em instantes."
      : body?.message ?? "Não foi possível conectar. Confira sua internet e tente de novo.";
    throw Object.assign(new Error(message), { code: body?.error ?? "HTTP_" + res.status, info: body });
  }
  return body;
}
const post = (url, data) => request(url, { method: "POST", ...(data ? { headers: { "content-type": "application/json" }, body: JSON.stringify(data) } : {}) });

export const sendMessage = (payload) => post("/api/chat", payload);
export const confirmRun = (runId, permitirDuplicata) => post(`/api/runs/${runId}/confirm`, permitirDuplicata ? { permitirDuplicata: true } : {});
export const getLimit = () => request("/api/treasury/limit");
const put = (url, data) => request(url, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });

const del = (url) => request(url, { method: "DELETE" });

export const login = (email, password) => post("/api/auth/login", { email, password });
export const logout = () => post("/api/auth/logout");
export const getMe = () => request("/api/auth/me");
export const listConversations = () => request("/api/conversations");
export const getConversation = (id) => request(`/api/conversations/${encodeURIComponent(id)}`);
export const deleteConversation = (id) => del(`/api/conversations/${encodeURIComponent(id)}`);
export const deleteAllConversations = () => del("/api/conversations");
export const saveDecision = (conversationId, messageId, runId, state) =>
  post(`/api/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/decision`, { runId, state });

export const getDas = () => request("/api/treasury/das");
export const getSelic = () => request("/api/treasury/selic");
export const getLedger = () => request("/api/ledger");
export const markNotaPaid = (id) => post(`/api/ledger/notas/${encodeURIComponent(id)}/pagar`);
export const getClients = () => request("/api/crm/clients");
export const getCobranca = (key) => request(`/api/crm/clients/${encodeURIComponent(key)}/cobranca`);
export const getRuns = (limit = 8) => request(`/api/runs?limit=${limit}`);
export const getAudit = () => request("/api/audit/summary");
export const getProfile = () => request("/api/profile");
export const updateProfile = (data) => put("/api/profile", data);
export const getSettings = () => request("/api/settings");
export const updateSettings = (data) => put("/api/settings", data);

const MAX_IMAGE_BYTES = 2_900_000;   // folga sob o limite de 3 MB: em base64 vira ~3,9 MB, abaixo dos ~4,5 MB por pedido da Vercel
// Tentativas em ordem: primeiro a qualidade, depois o lado (nunca abaixo de 1600 px: nota A4 precisa continuar legível).
const IMAGE_STEPS = [[2000, 0.88], [2000, 0.8], [2000, 0.72], [1800, 0.78], [1800, 0.66], [1600, 0.72], [1600, 0.6]];

/** Abre a imagem já na orientação certa (EXIF). JPG, PNG, WebP e, onde o navegador decodifica, HEIC. */
async function decodeImage(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close?.() };
    } catch { /* cai para <img>, que também respeita o EXIF nos navegadores atuais */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Não consegui abrir essa imagem. Envie JPG, PNG ou WebP (ou o PDF da nota)."));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
  } finally { URL.revokeObjectURL(url); }
}

const jpegAt = (img, longSide, quality) => {
  const scale = Math.min(1, longSide / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";            // PNG com fundo transparente não vira preto
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img.source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
};

/**
 * Prepara a foto para o envio: gira conforme o EXIF, converte HEIC/WebP/PNG em JPEG e reduz só até caber em 3,3 MB,
 * com lado maior de até 2000 px. A prévia na tela é pequena.
 */
export async function compressImage(file) {
  const img = await decodeImage(file);
  try {
    let url = "";
    for (const [side, q] of IMAGE_STEPS) {
      url = jpegAt(img, side, q);
      if ((url.length - url.indexOf(",") - 1) * 0.75 <= MAX_IMAGE_BYTES) break;
    }
    const base64 = url.split(",")[1] ?? "";
    if (base64.length * 0.75 > MAX_IMAGE_BYTES) throw new Error("A foto é pesada demais para enviar com boa leitura. Envie o PDF da nota.");
    return { base64, preview: jpegAt(img, 480, 0.5) };
  } finally { img.close(); }
}

// ───── Privacidade e conta (LGPD) ─────
export const getPrivacy = () => request("/api/privacy");
export const acceptPrivacy = (versao) => post("/api/account/privacy", { versao });
export const exportAccount = () => request("/api/account/export");
export const deleteAccount = (password) =>
  request("/api/account", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ password, confirmacao: "APAGAR" }) });

/** Baixa um objeto como arquivo JSON no aparelho. */
export function downloadJson(data, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ───── Anexos: foto, PDF, XML da nota e outros arquivos ─────
export const ACCEPT_FILES = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,.webp,application/pdf,.pdf,.xml,text/xml,application/xml,.docx,.xlsx,.csv,.txt,.md,.json";
const MAX_FILE = 3_000_000;   // o servidor confere de novo (tipo real, tamanho, páginas, senha)
const OTHER = /\.(docx|xlsx|csv|txt|md|json|xml)$/i;

const readAs = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error("Não consegui ler o arquivo."));
  r.readAsDataURL(file);
});
const base64Of = async (file) => String(await readAs(file)).split(",")[1] ?? "";
const short = (name) => (name.length > 40 ? name.slice(0, 28) + "…" + name.slice(-9) : name);

/**
 * Arquivo escolhido → { anexo, preview?, label }. Foto é reduzida; PDF vai inteiro; os outros (DOCX, XLSX, CSV, TXT,
 * XML…) vão como "file" e o servidor decide: nota fiscal vai para a conferência, o resto o assistente lê e responde.
 */
export async function readAttachment(file) {
  const name = file.name || "arquivo";
  const isImage = /^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(name);
  // Foto de celular passa de 3 MB: ela é reduzida abaixo. Os outros arquivos seguem o limite.
  if (file.size > (isImage ? 30_000_000 : MAX_FILE)) throw new Error(isImage ? "Foto grande demais." : "Arquivo grande demais: o limite é 3 MB.");
  if (/\.pdf$/i.test(name) || file.type === "application/pdf") {
    return { anexo: { kind: "pdf", base64: await base64Of(file), nome: name }, label: `PDF · ${short(name)}` };
  }
  if (isImage) {
    const { base64, preview } = await compressImage(file);
    return { anexo: { kind: "image", mediaType: "image/jpeg", base64, nome: name }, preview, label: "Foto" };
  }
  if (OTHER.test(name)) {
    const ext = name.split(".").pop().toUpperCase();
    return { anexo: { kind: "file", nome: name, base64: await base64Of(file) }, label: `${ext} · ${short(name)}` };
  }
  if (/\.(doc|xls)$/i.test(name)) throw new Error("Formato antigo. Salve como .docx ou .xlsx e envie de novo.");
  throw new Error("Formato não aceito. Envie foto (JPG, PNG, WebP ou HEIC), PDF, DOCX, XLSX, CSV, TXT ou o XML da nota.");
}

// ───── Ações confirmadas pela pessoa, pendências e DAS ─────
export const undoRun = (runId) => post(`/api/runs/${encodeURIComponent(runId)}/desfazer`);
export const setNotaPaid = (id, pago = true) => post(`/api/ledger/notas/${encodeURIComponent(id)}/pagar`, { pago });
export const deleteRecord = (registro, id) => del(`/api/ledger/${registro === "despesa" ? "despesas" : "notas"}/${encodeURIComponent(id)}`);
export const getDasList = (ano) => request(`/api/das${ano ? `?ano=${ano}` : ""}`);
export const markDasPaid = (competencia) => post(`/api/das/${encodeURIComponent(competencia)}/pago`);
export const unmarkDasPaid = (competencia) => del(`/api/das/${encodeURIComponent(competencia)}/pago`);
export const getAlertas = () => request("/api/alertas");
export const dismissAlerta = (chave) => post(`/api/alertas/${encodeURIComponent(chave)}/dispensar`);

// ───── Clientes, notas e despesas (cadastro e lançamento manual) ─────
const patch = (url, data) => request(url, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
const enc = encodeURIComponent;

/** { nome, documento?, telefone?, email?, observacao? } → cliente da carteira (com os números das notas). 409 CLIENTE_DUPLICADO. */
export const createClient = (data) => post("/api/crm/clients", data);
/** Só os campos que mudaram. Mudar nome ou documento leva as notas do cliente junto. */
export const updateClient = (id, data) => patch(`/api/crm/clients/${enc(id)}`, data);
/** Apaga só o cadastro: as notas continuam. → { ok, notasMantidas } */
export const deleteClient = (id) => del(`/api/crm/clients/${enc(id)}`);

/** Nota já emitida, lançada à mão (valor em centavos). → { nota, limite }. 409 POSSIBLE_DUPLICATE sem permitirDuplicata. */
export const createNota = (data) => post("/api/ledger/notas", data);
export const updateNota = (id, data) => patch(`/api/ledger/notas/${enc(id)}`, data);
/** → { despesa }. 409 POSSIBLE_DUPLICATE sem permitirDuplicata. */
export const createDespesa = (data) => post("/api/ledger/despesas", data);
export const updateDespesa = (id, data) => patch(`/api/ledger/despesas/${enc(id)}`, data);

/** Executa uma ação que o chat propôs, depois do clique da pessoa. */
export function runAction(a) {
  if (a.tipo === "MARCAR_NOTA_PAGA") return setNotaPaid(a.notaId, true);
  if (a.tipo === "MARCAR_NOTA_ABERTA") return setNotaPaid(a.notaId, false);
  if (a.tipo === "MARCAR_DAS_PAGO") return markDasPaid(a.competencia);
  if (a.tipo === "EXCLUIR_REGISTRO") return deleteRecord(a.registro, a.id);
  if (a.tipo === "CRIAR_CLIENTE") return createClient({ ...a.cliente, ...(a.chave ? { chave: a.chave } : {}) });
  if (a.tipo === "EDITAR_CLIENTE") return updateClient(a.id, a.patch);
  if (a.tipo === "EXCLUIR_CLIENTE") return deleteClient(a.id);
  if (a.tipo === "REGISTRAR_NOTA") return createNota({ ...a.nota, ...(a.chave ? { chave: a.chave } : {}), ...(a.permitirDuplicata ? { permitirDuplicata: true } : {}) });
  if (a.tipo === "REGISTRAR_DESPESA") return createDespesa({ ...a.despesa, ...(a.chave ? { chave: a.chave } : {}), ...(a.permitirDuplicata ? { permitirDuplicata: true } : {}) });
  if (a.tipo === "EDITAR_REGISTRO") return a.registro === "despesa" ? updateDespesa(a.id, a.patch) : updateNota(a.id, a.patch);
  return Promise.reject(new Error("Ação desconhecida."));
}
/** Chave estável da ação, para lembrar a decisão na conversa. */
export const actionKey = (a) => a.runId ?? `${a.tipo}:${a.notaId ?? a.competencia ?? a.chave ?? a.id}`;

// ───── Planos e assinatura (checkout simulado, sem cobrança) ─────
/** Catálogo público: [{ slug, name, price, per, priceCents, interval, lead, features[], limits }]. */
export const getPlans = () => request("/api/plans");
/** { plano, assinatura, uso: { arquivosNoMes, arquivosPorMes, ... } } */
export const getSubscription = () => request("/api/subscription");
/** Ativa o plano na hora (mock). Devolve o mesmo formato de getSubscription. */
export const subscribe = (plan) => post("/api/subscription", { plan });
/** Cancela na hora e volta ao Grátis. 409 NO_PAID_PLAN se já está no Grátis. */
export const cancelSubscription = () => post("/api/subscription/cancel");

/* ── Conta nova, senha e boas-vindas (criar conta, esqueci a senha, onboarding por CNPJ) ── */
// Rotas públicas devolvem 204 sem corpo: tratadas aqui, sem passar pelo redirecionamento do 401.
async function send(url, data, method = "POST") {
  let res;
  try {
    // Sem corpo, sem content-type: o Fastify recusa JSON vazio (400).
    res = await fetch(url, { method, ...(data ? { headers: { "content-type": "application/json" }, body: JSON.stringify(data) } : {}) });
  } catch {
    throw Object.assign(new Error("Sem conexão. Confira a internet e tente de novo."), { code: "OFFLINE" });
  }
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  // Sessão vencida no meio do fluxo (boas-vindas): volta para entrar, como em request().
  if (res.status === 401 && body?.error === "UNAUTHENTICATED" && !url.startsWith("/api/auth/")) {
    window.location.assign("/entrar?next=" + encodeURIComponent(window.location.pathname + window.location.search));
  }
  if (!res.ok) throw Object.assign(new Error(body?.message ?? "Não foi possível conectar. Confira sua internet e tente de novo."), { code: body?.error ?? "HTTP_" + res.status, data: body?.dados ?? null });
  return body;
}
export const signup = (name, email, password) => send("/api/auth/signup", { name, email, password });
export const forgotPassword = (email) => send("/api/auth/forgot", { email });
export const resetPassword = (token, password) => send("/api/auth/reset", { token, password });
export const lookupCnpj = (cnpj) => send(`/api/onboarding/cnpj/${encodeURIComponent(cnpj)}`, undefined, "GET");
export const completeOnboarding = (data) => send("/api/onboarding", data);
export const skipOnboarding = () => send("/api/onboarding/pular");

/**
 * Uso de IA: { perguntas: { mes: { usadas, limite, percentual, renovaTexto }, semana: { usadas, limite, percentual, renovaEm, renovaDia },
 * dia, extras: { comprados, usados, disponiveis } }, arquivos: { usados, limite }, pacote: { quantidade, precoCents },
 * mes: { creditos, tokens, turnos }, porFonte, semanas: [{ semana, perguntas, creditos }] (8, a atual por último) }
 */
export const getUso = () => request("/api/uso");
/** Pacote avulso de perguntas extras (checkout simulado). Devolve o mesmo formato de getUso. */
export const buyPack = () => post("/api/pacotes");

// ───── Documentos (arquivos do chat e enviados direto) ─────
/** { filtro: "salvos" | "todos", categoria?, q?, limit?, offset? } → { documentos, total, limit, offset } */
export const listDocumentos = ({ filtro = "salvos", categoria, q, limit = 30, offset = 0 } = {}) => {
  const p = new URLSearchParams({ filtro, limit: String(limit), offset: String(offset) });
  if (categoria) p.set("categoria", categoria);
  if (q) p.set("q", q);
  return request(`/api/documentos?${p}`);
};
/** Só o que muda: { salvo?, titulo?, categoria?, observacao? } → { documento } */
export const patchDocumento = (id, data) => patch(`/api/documentos/${enc(id)}`, data);
export const deleteDocumento = (id) => del(`/api/documentos/${enc(id)}`);
/** Envio direto para a biblioteca. `anexo` é o de readAttachment (foto, PDF ou arquivo). */
export const uploadDocumento = (anexo, extra = {}) => post("/api/documentos", { anexo, ...extra });
