# Avaliações (eval)

Scripts para medir a qualidade do assistente e da leitura de notas. Não fazem parte do servidor nem dos testes (`npm test`), e a maioria **gasta a chave da Anthropic**. Nenhum deles usa o `DATABASE_URL` do `.env`: os que precisam de banco usam PGlite em memória.

| Script | O que mede | Chama a API ao vivo? | Como rodar |
|---|---|---|---|
| `run.ts` + `casos.ts` + `score.ts` | Eval do chat: 30 casos (parâmetros, Rio, dados ao vivo, vigência, adversariais) pontuados por regras determinísticas | Sim (gasta cota) | `npm run eval -- --modo=emprio --model=claude-haiku-5-5 --reps=3` |
| `nfse/` | Acurácia campo a campo da leitura de nota em imagem (18 imagens sintéticas, com gabarito) | Sim (gasta cota) | `npx tsx eval/nfse/run.ts --model claude-haiku-5-5` |
| `direct-answers.ts` | Roteador de respostas diretas (sem IA): taxa de acerto e falsos positivos (meta: zero) | Não | `npx tsx eval/direct-answers.ts` |
| `tokens.ts` | Tokens de entrada de um turno típico do chat, pela contagem oficial (`messages.countTokens`) | Só a contagem de tokens, sem gerar texto (custo desprezível) | `npx tsx eval/tokens.ts` |
| `cache-live.ts` | Confere o cache de prompt com um turno ao vivo (o 1º passo grava o prefixo, os seguintes leem) | Sim (centavos) | `npx tsx eval/cache-live.ts` |

`ANTHROPIC_API_KEY` precisa estar em `backend/.env` para tudo que chama a API.

## Eval do chat (`run.ts`)

```bash
npm run eval -- --modo=emprio   --model=claude-haiku-5-5 --reps=3   # o Emprio completo (loop, ferramentas, harness)
npm run eval -- --modo=baseline --model=claude-haiku-5-5 --reps=3   # o mesmo modelo sem nada do Emprio (comparação)
npm run eval -- --modo=emprio --ids=P1,A1                           # só alguns casos
```

Cada caso em `casos.ts` traz a pergunta, o que a resposta deve conter (valores em reais ou expressões) e afirmações proibidas. `score.ts` mede o acerto e, à parte, número sem fonte, citação desconhecida e ação falsa. O gabarito é datado de 28/11/2026, vem da mesma base do produto e **não foi validado por contador**. O modo `emprio` reseta a conta de demonstração a cada caso e roda em série.

Saída: `eval/resultados/<modo>-<modelo>.json` e `.md`. A pasta é ignorada pelo git (resultados de exemplo ficam só localmente, ~100 KB).

## Eval de NFS-e em imagem (`nfse/`)

Mede a extração (`classify_and_extract_document`) contra o modelo real. Detalhes do dataset, das degradações e de como ler os resultados em [`nfse/README.md`](nfse/README.md). Os resultados de referência (`nfse/results/`, ~230 KB) ficam versionados: foram a base da decisão de usar o Haiku na 1ª leitura e o Sonnet no escalonamento (Haiku 69% x Sonnet 91%). As imagens (`nfse/images/`, ~2,5 MB) também são versionadas; regenerá-las exige Chrome e `playwright-core` (`npx tsx eval/nfse/generate.ts`).

## Sem custo

`direct-answers.ts` roda sem rede, sem banco e sem chave. Se mexer em `src/chat/direct.ts`, rode-o: um falso positivo manda ao código uma pergunta que deveria ir ao modelo.
