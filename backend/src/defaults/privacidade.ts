// Aviso de privacidade (LGPD). Mudar o texto = mudar a versão: todos aceitam de novo antes de usar o assistente.
// Decisão (SPEC §9 D-3): o arquivo enviado não é guardado; só os dados extraídos, o tipo e o hash.
export const PRIVACY_VERSION = "2026-11-28";

export const PRIVACY_NOTICE = {
  versao: PRIVACY_VERSION,
  titulo: "Como o Emprio trata os seus dados",
  itens: [
    "Para responder e ler documentos, o Emprio envia a sua mensagem e o arquivo anexado ao provedor do modelo de IA (Anthropic). A chave Pix e o seu nome não vão junto.",
    "Documentos podem ter dados de outras pessoas, como o CPF ou CNPJ de um cliente. Envie só o que for preciso para o seu MEI.",
    "O arquivo em si não fica guardado. Ficam os dados lidos dele (valor, data, cliente), a análise e a conversa.",
    "Para consultar CNPJ, vai às bases públicas (BrasilAPI, CNPJá) só o número que você informar. Ao Banco Central e ao IBGE vão só códigos.",
    "Análises que você não confirmou são apagadas depois de 90 dias. Conversas paradas por 1 ano também.",
    "Você pode baixar todos os seus dados ou apagar a conta a qualquer momento, em Conta.",
  ],
};
