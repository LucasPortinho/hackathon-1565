// Ferramentas do chat (PLANO-FASE-2 §3.2). Cada uma devolve fatos e fontes com id; o código os insere na resposta.
import type { ChatTool } from "../types.js";
import { calcularDas, consultarTetoMei, simularFaturamento } from "./limite.js";
import { buscarLegislacao } from "./legislacao.js";
import { consultarCnae, consultarCnpj, consultarSelic } from "./externos.js";
import { listarClientes, prepararCobranca } from "./clientes.js";
import { planoDas, simularReserva, verificarAtividade } from "./planos.js";
import { buscarDocumentos, consultarRegistros, prepararAcao, verPendencias } from "./conta.js";
import { listarDocumentos, lerDocumento } from "./documentos.js";
import { prepararCliente, prepararRegistro } from "./cadastros.js";

export const CHAT_TOOLS: ChatTool[] = [
  consultarTetoMei, calcularDas, buscarLegislacao, consultarCnpj, consultarCnae, consultarSelic,
  simularFaturamento, listarClientes, prepararCobranca, verificarAtividade, simularReserva, planoDas,
  verPendencias, consultarRegistros, buscarDocumentos, prepararAcao, prepararCliente, prepararRegistro, listarDocumentos, lerDocumento,
];

export const chatToolByName = (name: string): ChatTool | undefined => CHAT_TOOLS.find((t) => t.name === name);

export { obterSelic, sanitizeExterno } from "./common.js";
