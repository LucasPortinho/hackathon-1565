// Roteamento documento × pergunta com frases rotuladas (SPEC Parte II, CA-REL-1): acerto mínimo de 95%
// e nenhuma pergunta mandada ao pipeline de registro. Frases escritas como um MEI escreveria, sem acento às vezes.
import { describe, expect, it } from "vitest";
import { detectIntents, isDocumentRequest } from "../src/chat/router.js";

// DOC = vai ao pipeline (prepara registro de receita ou despesa). CHAT = pergunta ou pedido ao assistente.
const FRASES: [string, "DOC" | "CHAT"][] = [
  ["fiz um serviço de R$ 450 pro João, troca de tomada", "DOC"],
  ["troquei o quadro de luz da padaria, 1.200 reais", "DOC"],
  ["instalei 6 tomadas na casa da Mariana por R$ 300", "DOC"],
  ["emite uma nota de 800 reais para o Condomínio Mar Azul", "DOC"],
  ["gera a nota de R$ 1.150 do bar sabor de botafogo", "DOC"],
  ["comprei material elétrico, R$ 389,90 na distribuidora", "DOC"],
  ["recebi R$ 600 da clínica pela manutenção", "DOC"],
  ["prestei serviço de manutenção no condomínio, R$ 2.000", "DOC"],
  ["vendi um disjuntor por 80 reais pro vizinho", "DOC"],
  ["consertei o chuveiro da academia, cobrei R$ 150", "DOC"],
  ["faz a nota de 500 pra padaria", "DOC"],
  ["nota de 350 pro joão silva cpf 529.982.247-25", "DOC"],
  ["fiz a instalação elétrica do salão, 3 mil reais, cliente Beleza Pura Ltda", "DOC"],
  ["paguei R$ 120 no contador esse mês", "CHAT"],
  ["quanto falta pro teto?", "CHAT"],
  ["qual o valor do DAS?", "CHAT"],
  ["quanto eu já faturei esse ano?", "CHAT"],
  ["posso emitir nota de 15 mil?", "CHAT"],
  ["se eu fizer um serviço de R$ 20.000 passo do teto?", "CHAT"],
  ["o teto é 81 mil mesmo?", "CHAT"],
  ["o que acontece se eu passar de 81 mil?", "CHAT"],
  ["quem está me devendo?", "CHAT"],
  ["a academia me pagou a nota de outubro", "CHAT"],
  ["o joão me pagou 450 ontem", "CHAT"],
  ["já paguei o DAS de outubro", "CHAT"],
  ["marca a nota da padaria como paga", "CHAT"],
  ["apaga a despesa de 120 reais", "CHAT"],
  ["exclui a nota de 500 que eu lancei errado", "CHAT"],
  ["o que eu preciso fazer essa semana?", "CHAT"],
  ["tenho algo pra pagar?", "CHAT"],
  ["recebi uma notificação da prefeitura, o que faço?", "CHAT"],
  ["recebi uma multa de 200 reais, posso contestar?", "CHAT"],
  ["engenheiro pode ser MEI?", "CHAT"],
  ["posso contratar um funcionário?", "CHAT"],
  ["quanto rende guardar 500 por mês na selic?", "CHAT"],
  ["qual a selic hoje?", "CHAT"],
  ["preciso de inscrição estadual?", "CHAT"],
  ["como faço a declaração anual?", "CHAT"],
  ["o perdão da dívida do INSS é automático?", "CHAT"],
  ["consulta o cnpj 33.000.167/0001-01", "CHAT"],
  ["cobra a academia pra mim", "CHAT"],
  ["prepara a cobrança do cliente que está atrasado", "CHAT"],
  ["quanto eu gastei em outubro?", "CHAT"],
  ["mostra minhas notas de novembro", "CHAT"],
  ["cadê a notificação que eu mandei semana passada?", "CHAT"],
  ["oi", "CHAT"],
  ["bom dia, tudo bem?", "CHAT"],
  ["obrigado!", "CHAT"],
  ["se eu cobrar 1.200 por mês do condomínio, quanto fecho no ano?", "CHAT"],
  ["vale a pena abrir um MEI pra quem fatura 5 mil por mês?", "CHAT"],
  ["meu cliente quer nota de 10 mil, posso?", "CHAT"],
  ["qual a diferença entre nota pra pessoa física e jurídica?", "CHAT"],
  ["preciso emitir nota pra pessoa física?", "CHAT"],
  ["quanto posso faturar em dezembro?", "CHAT"],
  ["o DAS de 2027 vai ser quanto?", "CHAT"],
  ["tenho DAS atrasado, como regularizo?", "CHAT"],
  ["meu limite agora é 110 mil?", "CHAT"],
  ["dá pra parcelar o DAS?", "CHAT"],
  ["me explica o que é o SIMEI", "CHAT"],
  ["o que é a nota carioca?", "CHAT"],
];

describe("roteamento com frases reais (CA-REL-1)", () => {
  const rota = (m: string) => (isDocumentRequest({ mensagem: m }) ? "DOC" : "CHAT");
  const erros = FRASES.filter(([m, esperado]) => rota(m) !== esperado).map(([m, esperado]) => `${esperado}≠${rota(m)}: ${m}`);

  it(`acerta pelo menos 95% de ${FRASES.length} frases`, () => {
    expect(FRASES.length).toBeGreaterThanOrEqual(60);
    expect(erros, erros.join("\n")).toHaveLength(0);
    expect(1 - erros.length / FRASES.length).toBeGreaterThanOrEqual(0.95);
  });
  it("nenhuma pergunta vai ao pipeline de registro", () => {
    const perguntasNoPipeline = FRASES.filter(([m, e]) => e === "CHAT" && rota(m) === "DOC");
    expect(perguntasNoPipeline.map(([m]) => m)).toEqual([]);
  });
  it("pedidos de ação têm a intenção ACAO (exigem preparar_acao)", () => {
    for (const m of ["a academia me pagou a nota de outubro", "já paguei o DAS de outubro", "marca a nota da padaria como paga", "apaga a despesa de 120 reais", "exclui a nota de 500 que eu lancei errado"]) {
      expect(detectIntents(m).map((i) => i.nome), m).toContain("ACAO");
    }
  });
});
