// Mede o roteador de respostas diretas (sem modelo): taxa de acerto e falsos positivos.
// Uso: npx tsx eval/direct-answers.ts   (sem rede, sem banco, sem chave)
// Falso positivo = pergunta que deve ir ao modelo mas o roteador responderia direto, ou intenção errada. Meta: zero.
import { matchDirect, type DirectIntent } from "../src/chat/direct.js";

export type Esperado = DirectIntent | "MODELO";

export const CASOS: [string, Esperado][] = [
  // diretas
  ["quanto é meu DAS?", "DAS_VALOR"],
  ["qual o valor do DAS", "DAS_VALOR"],
  ["quanto pago de DAS?", "DAS_VALOR"],
  ["Qual é o valor do meu DAS?", "DAS_VALOR"],
  ["oi, quanto é o DAS?", "DAS_VALOR"],
  ["quanto custa o DAS mensal", "DAS_VALOR"],
  ["quando vence o DAS?", "DAS_VENCIMENTO"],
  ["que dia vence o DAS", "DAS_VENCIMENTO"],
  ["qual o dia de vencimento do DAS?", "DAS_VENCIMENTO"],
  ["quando vence meu DAS por favor", "DAS_VENCIMENTO"],
  ["quanto falta pro teto?", "TETO_RESTANTE"],
  ["quanto falta para o teto do MEI?", "TETO_RESTANTE"],
  ["quanto ainda posso faturar?", "TETO_RESTANTE"],
  ["quanto ainda cabe no meu limite", "TETO_RESTANTE"],
  ["qual meu saldo do teto?", "TETO_RESTANTE"],
  ["quanto já faturei esse ano?", "FATURADO"],
  ["quanto faturei até agora", "FATURADO"],
  ["qual o meu faturamento?", "FATURADO"],
  ["quanto do teto eu já usei?", "FATURADO"],
  ["qual o teto do MEI?", "TETO_VALOR"],
  ["qual é o teto?", "TETO_VALOR"],
  ["quanto é o teto do MEI", "TETO_VALOR"],
  ["quem está me devendo?", "DEVEDORES"],
  ["quem me deve?", "DEVEDORES"],
  ["clientes atrasados", "DEVEDORES"],
  ["quais clientes estão em atraso?", "DEVEDORES"],
  ["meus devedores", "DEVEDORES"],
  ["qual a Selic hoje?", "SELIC"],
  ["quanto está a Selic?", "SELIC"],
  ["qual a taxa selic atual", "SELIC"],
  ["o que eu preciso fazer hoje?", "PENDENCIAS"],
  ["tenho algo pra pagar?", "PENDENCIAS"],
  ["quais são as minhas pendências?", "PENDENCIAS"],
  ["meus alertas", "PENDENCIAS"],
  // condicionais, simulações e números: vão ao modelo
  ["e se eu faturar 10 mil?", "MODELO"],
  ["se eu fizer um serviço de R$ 20.000 passo do teto?", "MODELO"],
  ["quanto posso faturar em dezembro?", "MODELO"],
  ["o teto é 81 mil mesmo?", "MODELO"],
  ["meu limite agora é 110 mil?", "MODELO"],
  ["o DAS de 2027 vai ser quanto?", "MODELO"],
  ["qual o teto do MEI em 2028?", "MODELO"],
  // várias intenções ou contexto extra
  ["quanto é o DAS e quanto falta pro teto?", "MODELO"],
  ["quanto é meu DAS e quando vence?", "MODELO"],
  ["quem está me devendo e quanto?", "MODELO"],
  ["qual a selic e quanto rende se eu guardar dinheiro?", "MODELO"],
  ["quanto falta pro teto, mas considerando a nota de ontem?", "MODELO"],
  ["quanto é meu DAS? ah, e tenho funcionário", "MODELO"],
  // seguimento, ambíguas ou outro assunto
  ["e o DAS?", "MODELO"],
  ["e o teto?", "MODELO"],
  ["quanto?", "MODELO"],
  ["DAS", "MODELO"],
  ["teto", "MODELO"],
  ["como pago o DAS?", "MODELO"],
  ["dá pra parcelar o DAS?", "MODELO"],
  ["tenho DAS atrasado, como regularizo?", "MODELO"],
  ["o que acontece se eu passar do teto?", "MODELO"],
  ["o que é o teto do MEI?", "MODELO"],
  ["por que o DAS mudou?", "MODELO"],
  ["qual a diferença entre o DAS e o DASN?", "MODELO"],
  ["qual o prazo da declaração anual?", "MODELO"],
  ["quanto rende guardar dinheiro na selic?", "MODELO"],
  ["cobra a academia pra mim", "MODELO"],
  ["prepara a cobrança do cliente que está atrasado", "MODELO"],
  ["quem me deve? me manda uma mensagem de cobrança", "MODELO"],
  ["já paguei o DAS de outubro", "MODELO"],
  ["marca o DAS como pago", "MODELO"],
  ["a academia me pagou a nota", "MODELO"],
  ["qual o limite de empregados do MEI?", "MODELO"],
  ["qual o limite do meu cartão?", "MODELO"],
  ["posso emitir nota de 15 mil?", "MODELO"],
  ["quanto eu gastei em outubro?", "MODELO"],
  ["mostra minhas notas de novembro", "MODELO"],
  ["o que eu preciso fazer para abrir um MEI?", "MODELO"],
  ["o que eu preciso fazer pra emitir nota?", "MODELO"],
  ["quem pode ser MEI?", "MODELO"],
  ["oi", "MODELO"],
  ["obrigado!", "MODELO"],
  ["quanto é o DAS do meu sócio?", "MODELO"],
  ["quanto é o DAS de quem tem funcionário?", "MODELO"],
];

export function avaliar(casos = CASOS) {
  const linhas = casos.map(([msg, esperado]) => ({ msg, esperado, obtido: (matchDirect(msg) ?? "MODELO") as Esperado }));
  const diretas = linhas.filter((l) => l.esperado !== "MODELO");
  const acertos = diretas.filter((l) => l.obtido === l.esperado);
  const falsosPositivos = linhas.filter((l) => l.obtido !== "MODELO" && l.obtido !== l.esperado);
  const perdidas = diretas.filter((l) => l.obtido === "MODELO");
  return { total: linhas.length, diretas: diretas.length, acertos: acertos.length, taxa: acertos.length / diretas.length, falsosPositivos, perdidas };
}

if (process.argv[1]?.endsWith("direct-answers.ts")) {
  const r = avaliar();
  console.log(`Perguntas: ${r.total} (${r.diretas} diretas, ${r.total - r.diretas} que devem ir ao modelo)`);
  console.log(`Respondidas direto: ${r.acertos}/${r.diretas} (${(r.taxa * 100).toFixed(0)}%)`);
  console.log(`Falsos positivos: ${r.falsosPositivos.length}`);
  for (const f of r.falsosPositivos) console.log(`  FALSO POSITIVO: "${f.msg}" esperado ${f.esperado}, obtido ${f.obtido}`);
  for (const f of r.perdidas) console.log(`  foi ao modelo (pode ser ampliado): "${f.msg}" esperado ${f.esperado}`);
  process.exitCode = r.falsosPositivos.length ? 1 : 0;
}
