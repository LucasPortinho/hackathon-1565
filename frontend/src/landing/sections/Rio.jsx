// Feito no Rio: a foto abre como uma janela e, embaixo, as fontes que sustentam cada resposta.
const SOURCES = [
  ["Receita Federal", "DAS, teto anual e regras do MEI"],
  ["Prefeitura do Rio", "Nota Carioca e ISS de serviços"],
  ["Lei Complementar 123/2006", "Simples Nacional e o regime do MEI"],
  ["Portal do Empreendedor", "Abertura, alteração e baixa do CNPJ"],
];

export default function Rio() {
  return (
    <section className="rio" aria-labelledby="rio-title">
      <figure className="rio-frame">
        <img src="/img/image.png" alt="O Rio de Janeiro visto do Corcovado ao pôr do sol, com a Baía de Guanabara e o Pão de Açúcar" loading="lazy" />
        <figcaption>
          <h2 id="rio-title">Nasceu aqui.<br />Conhece as regras daqui.</h2>
        </figcaption>
      </figure>
      <div className="rio-body">
        <p className="rio-lead rv">Assistente genérico responde sobre qualquer lugar. O Emprio sabe o que vale para quem trabalha no Rio, e mostra de onde tirou cada resposta.</p>
        <dl className="rio-sources rv">
          {SOURCES.map(([who, what]) => (
            <div key={who}><dt>{who}</dt><dd>{what}</dd></div>
          ))}
        </dl>
      </div>
    </section>
  );
}
