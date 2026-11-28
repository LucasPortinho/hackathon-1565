// O histórico de decisões: quem fez o quê, e quando. Cada linha entra conforme a rolagem.
const LOG = [
  { time: "14:02", who: "Emprio", text: "Preparou o espelho da NFS-e de R$ 620,00 para o Condomínio Edifício Mar Azul.", state: "wait", tag: "Aguardando você" },
  { time: "14:03", who: "Você", text: "Conferiu os dados e confirmou o registro no faturamento.", state: "ok", tag: "Confirmado" },
  { time: "14:03", who: "Emprio", text: "Registrou a nota. O ano agora está em R$ 64.620,00, 79,8% do teto.", state: "done", tag: "Desfazer" },
  { time: "16:40", who: "Emprio", text: "Calculou o DAS de novembro: R$ 86,05, vence dia 20. O pagamento é com você, no app oficial ou no banco.", state: "wait", tag: "Aguardando você" },
];

export default function DecisionLog() {
  return (
    <figure className="log" aria-label="Exemplo de histórico de decisões">
      <figcaption className="log-head"><b>Histórico</b><span>Hoje, 28 de novembro</span></figcaption>
      <ol>
        {LOG.map((l, i) => (
          <li key={i} className="rv" data-state={l.state}>
            <time>{l.time}</time>
            <div>
              <span className="log-who">{l.who}</span>
              <p>{l.text}</p>
            </div>
            <span className="log-tag">{l.tag}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
