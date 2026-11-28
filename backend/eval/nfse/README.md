# Eval de leitura de NFS-e em imagem

Mede a acurácia campo a campo da extração (`classify_and_extract_document`) contra o modelo real, com imagens sintéticas e gabarito.

## Dataset
18 imagens em `images/` + gabarito em `truth/NN.json` (`{ meta, expected }`; `expected` no formato neutro: emitente/tomador{nome,doc,municipio,uf}, numero, chave_acesso, competencia, data_emissao, codigo_servico, descricao, municipio_incidencia, iss_retido, aliquota, valor_servico, descontos, valor_liquido; `null` = o documento não traz o campo).
- Layouts: DANFSe v1.0 (padrão nacional), Nota Carioca (legado), recibo/nota avulsa.
- Degradações: clean, phone (perspectiva, rotação 3-8 graus, gradiente de luz, JPEG q60), lowres (lado maior 900px, JPEG q70), blur (faixa central desfocada), rot90, crop (margens cortadas).
- Papéis: Rafael (DEMO_PROFILE, CNPJ 48.173.629/0001-60) como emitente, como tomador, e notas de terceiros. CNPJ/CPF gerados com dígito verificador válido; nenhuma empresa real.
- Os casos estão em `gen/cases.ts` (determinísticos), os layouts em `gen/html.ts`.

## Regenerar as imagens
Precisa de Chrome instalado e do `playwright-core` (por padrão lido do scratchpad; ou `PLAYWRIGHT_CORE=/caminho/playwright-core/index.mjs`):

    npx tsx eval/nfse/generate.ts

## Rodar
Usa `ANTHROPIC_API_KEY` do `backend/.env`.

    npx tsx eval/nfse/run.ts --model claude-haiku-5-5 --limit 18
    npx tsx eval/nfse/run.ts --model claude-sonnet-5-5
    # opções: --ids 01,02  --concurrency 3  --tag nome  --tool-choice tool|auto

O Haiku usa `tool_choice` forçado, como o app; modelos maiores recusam isso e rodam com `auto` (+ "Chame a ferramenta agora" no system). Preços para custo são estimativas (US$/1M tokens: haiku 1/5, sonnet 3/15); sobrescreva com `PRICE_IN`/`PRICE_OUT`.

Pontos de importação do código do app ficam todos em `adapter.ts` (rules/prompt via `defaultRules`, tools via `agent/tools.buildTools`, mensagem via `agent/graph.buildUserContent`, `agent/model.modelOptions`, `DEMO_PROFILE`); se algo for renomeado, só esse arquivo muda e há fallback. O mapeamento da saída da ferramenta para o gabarito (aliases de nomes de campos, legado `contraparte_*` x `emitente`/`tomador`) fica em `score.ts` (`mapExtraction`). Campo que o schema não tem aparece como "não extraído" e fica fora da acurácia.

## Ler os resultados
`results/<modelo>.json` (completo: saída crua por imagem, campos, falhas) e `results/<modelo>.md`:
- **Por campo**: acerto entre os casos; "Faltou" = o modelo devolveu null/omitiu; "Errado" = valor diferente.
- **Por degradação / layout / papel**: acerto por campo e exact match (todos os campos extraídos certos na mesma imagem).
- **Falhas**: esperado x obtido.
- Normalização: documentos só dígitos; dinheiro em centavos; nomes sem acento/caixa com similaridade >= 0.85; datas para ISO; número/código sem zeros à esquerda e pontuação; descrição por recall de palavras >= 0.6; alíquota aceita 5 ou 0.05. `descontos` null conta como 0.
