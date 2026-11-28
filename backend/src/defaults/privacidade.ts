// Aviso de privacidade (LGPD). Mudar o texto = mudar a versão: todos aceitam de novo antes de usar o assistente.
// Decisão (SPEC §9 D-3, revista): o arquivo enviado no chat fica guardado, ligado à conversa, e sai junto com ela.
export const PRIVACY_VERSION = "2026-11-28.2";

export const PRIVACY_NOTICE = {
  versao: PRIVACY_VERSION,
  titulo: "Como o Emprio trata os seus dados",
  itens: [
    "Para responder e ler documentos, o Emprio envia a sua mensagem e o arquivo anexado ao provedor do modelo de IA (Anthropic). A chave Pix e o seu nome não vão junto.",
    "Documentos podem ter dados de outras pessoas, como o CPF ou CNPJ de um cliente. Envie só o que for preciso para o seu MEI.",
    "O arquivo que você anexa no chat (foto, PDF, planilha ou XML) fica guardado, ligado à conversa, e só você o vê. Apagar a conversa, ou a conta, apaga o arquivo. Ficam também os dados lidos dele (valor, data, cliente) e a análise.",
    "Para consultar CNPJ, vai às bases públicas (BrasilAPI, CNPJá) só o número que você informar. Ao Banco Central e ao IBGE vão só códigos.",
    "Análises que você não confirmou são apagadas depois de 90 dias. Conversas paradas por 1 ano também, com os arquivos delas.",
    "Você pode baixar todos os seus dados ou apagar a conta a qualquer momento, em Conta.",
  ],
};
