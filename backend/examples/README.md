# Exemplos de payloads

Corpos de requisição prontos para `curl` ou Postman. Base: `http://localhost:3333`. Os valores em dinheiro são em centavos.

Quase toda rota exige sessão: entre primeiro e guarde o cookie (`-c`/`-b` do curl). As rotas marcadas "admin" pedem também `x-admin-token` igual ao `ADMIN_TOKEN` do `.env`. A coleção completa está em `../postman/`.

| Arquivo | Rota | Observação |
|---|---|---|
| 01 | `POST /api/agent` | leitura de documento (texto); chama o modelo, precisa de `ANTHROPIC_API_KEY` |
| 02 | `POST /api/chat` | pergunta ao assistente; chama o modelo |
| 03 | `PUT /api/profile` | perfil do MEI |
| 04 | `PUT /api/settings` | `pctPoupanca` e `selicAnual` da conta (`demoNow` só com o token de administração) |
| 05 | `PUT /api/config/parameters/tetoMeiAnual` | admin |
| 06 | `PUT /api/config/cnaes/9602-5%2F03` | admin; CNAE com `/` vai como `%2F` |
| 07 | `PUT /api/config/parameters/maxSteps` | admin; espera 400 (valor fora da faixa) |
| 08 | `POST /api/ledger/notas` | registra nota |
| 09 | `POST /api/ledger/despesas` | registra despesa |
| 10 | `POST /api/crm/clients` | cadastra cliente |

```bash
# entrar (guarda o cookie de sessão)
curl -s -c /tmp/emprio.cookie -X POST localhost:3333/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"rafael@emprio.demo","password":"<DEMO_USER_PASSWORD>"}'

# registrar uma nota
curl -s -b /tmp/emprio.cookie -X POST localhost:3333/api/ledger/notas \
  -H 'content-type: application/json' --data @examples/08-nota-post.json

# rota de administração
curl -s -X PUT localhost:3333/api/config/parameters/tetoMeiAnual \
  -H 'content-type: application/json' -H "x-admin-token: $ADMIN_TOKEN" --data @examples/05-parametro-teto-put.json
```
