# Emprio — frontend

Interface web do Emprio, o assistente de gestão para MEI. Next.js 16 (App Router) com JSX, sem TypeScript e sem biblioteca de UI: o visual vem do CSS próprio e dos tokens em `src/design/tokens.css`.

## Stack

- Next.js 16 (App Router), React 19, JavaScript (JSX).
- CSS puro, com tokens em variáveis CSS. Fontes Geist e Geist Mono via `@fontsource`.
- Sem estado global nem camada de dados: as telas falam com a API por `fetch` (`src/chat/api.js`).
- Deploy na Vercel.

## Rotas

| Rota | Tela |
|---|---|
| `/` | Landing page |
| `/entrar` | Entrar |
| `/criar-conta` | Criar conta |
| `/esqueci-senha` | Pedir link de recuperação |
| `/redefinir-senha` | Definir nova senha |
| `/boas-vindas` | Primeiros passos (onboarding) |
| `/app` | O produto, protegido por sessão |

Dentro de `/app` a tela é escolhida por `?tela=`: `chat` (padrão), `painel`, `financas`, `documentos` e `conta`. Exemplo: `/app?tela=conta&plano=pro`.

O `src/proxy.js` (middleware do Next) manda `/app` para `/entrar?next=...` quando não existe o cookie `emprio_session`. Ele só confere a presença; quem valida a sessão é a API.

## Estrutura

```
src/
  app/          rotas (uma pasta por rota), layout.jsx, globals.css, icon.svg
  landing/      landing page
    Landing.jsx   ordem das seções (componente de servidor)
    landing.css   estilos da landing
    sections/     Nav, Statement, ProductTour, Month, Rio, DecisionLog,
                  LimitSimulator, Inputs, People, Pocket, Pricing, Finale...
    lib/motion.js hooks de rolagem e media query
  chat/         o app e as telas de acesso
    ChatApp.jsx   casca do /app: barra lateral, conversas, troca de tela
    Panels.jsx, Records.jsx, Documentos.jsx, Plan.jsx   painel, finanças, documentos, conta
    Answer.jsx, Mencoes.jsx   respostas da IA e @ para mencionar documentos
    AuthShell.jsx, Login.jsx, Signup.jsx, Password.jsx, Onboarding.jsx, Privacy.jsx
    api.js        cliente da API
    *.css         estilos por área
  design/       tokens.css (cores, tipo, espaço, movimento, componentes base) e Logo.jsx
  proxy.js      proteção de /app
public/img/     fotos da landing e do login, ícone
```

## Design system

O guia está em [`DESIGN.md`](DESIGN.md) e a fonte de verdade é [`src/design/tokens.css`](src/design/tokens.css), importado uma vez em `src/app/layout.jsx`. O CSS de cada área só combina tokens; não cria cores, tamanhos nem curvas novas.

## Proxy da API

O navegador só fala com o Next. O `next.config.mjs` reescreve `/api/*` para `${BACKEND_URL}/api/*` (padrão `http://localhost:3333`), com `proxyTimeout` de 60 s para as respostas longas da IA. Como tudo é mesma origem, o cookie de sessão `emprio_session` é de primeira parte e não há CORS.

## Rodando localmente

Precisa do backend rodando (veja o README da raiz).

```bash
cd backend && npm run local     # API em http://localhost:3333
cd frontend
npm install
npm run dev                     # http://localhost:3000
```

Outros scripts: `npm run build` e `npm start`.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `BACKEND_URL` | URL do backend, sem barra no final. Lida no build/start pelo `next.config.mjs`. Padrão `http://localhost:3333`. |
| `NEXT_PUBLIC_SITE_URL` | (opcional) URL pública do site, base dos metadados Open Graph. Na Vercel cai em `VERCEL_PROJECT_PRODUCTION_URL`. |

Para desenvolvimento use `frontend/.env.local` (ignorado pelo git).

## Deploy na Vercel

1. Importe o repositório e defina **Root Directory = `frontend`**. Framework Next.js, build e saída padrão.
2. Em Settings > Environment Variables (Production e Preview) defina `BACKEND_URL` com a URL de produção do backend. Sem ela o proxy aponta para `localhost` e nada funciona. Mudou o valor? Faça um novo deploy, pois os rewrites são resolvidos no build.
3. O backend precisa servir `/api/*` e emitir o cookie `emprio_session`.
