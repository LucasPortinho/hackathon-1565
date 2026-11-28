# Exemplos de payloads

Use com `curl` ou no Postman (body → raw → JSON). Base: `http://localhost:3333`.

| Arquivo | Método e rota |
|---|---|
| 01 / 02 / 03 | `POST /api/agent` (replay, sem chave) |
| 04 | `POST /api/agent` (live, precisa `ANTHROPIC_API_KEY` no `.env`) |
| 05 | `POST /api/agent` (live, texto livre). Sem `ANTHROPIC_API_KEY` responde 503, pois não há roteiro para cair |
| 06 | `PUT /api/profile` |
| 07 | `PUT /api/settings` |
| 08 | `PUT /api/config/parameters/tetoMeiAnual` |
| 09 | `PUT /api/config/prompts/system` |
| 10 | `PUT /api/config/cnaes/9602-5%2F03` |
| 11 | `PUT /api/config/restricted-terms/engenharia` |
| 12 | `PUT /api/config/peticao-iss-fundamentos` |
| 13 | `PUT /api/config/legal-basis/LB_NOVA` (troque o id na URL; use `active: false` para desativar, não há DELETE) |
| 14 | `PUT /api/config/parameters/maxSteps` (espera 400) |

Exemplo:

```bash
curl -s -X POST localhost:3333/api/agent -H 'content-type: application/json' --data @examples/01-agente-caso1-replay.json
```
