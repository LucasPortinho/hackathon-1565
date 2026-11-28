# Emprio — frontend

Next.js (App Router) com as telas do protótipo de design.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

| Rota | Tela |
|---|---|
| `/` | Landing page (narrativa guiada pela rolagem) |
| `/entrar` | Entrar, criar conta e recuperar acesso |
| `/onboarding` | Primeiros passos |
| `/app` | **Assistente de verdade**, ligado ao backend (`src/chat/`) |
| `/prototipo` | Protótipo de design, todo simulado (`?tela=…` abre as seções) |

- `src/landing/`: a landing page.
  - `Landing.jsx`: ordem das seções e os textos principais (componente de servidor).
  - `compositions/`: cenas do Remotion (papelada, demonstração do produto, conferência).
  - `scenes/`: liga a rolagem ao quadro do Remotion, sem interceptar o scroll. Durações em `scenes/config.js`.
  - `sections/`: navegação, abertura, simulador do teto, confirmação, pessoas e chamada final.
  - Com `prefers-reduced-motion` ou em telas baixas, as cenas viram imagens estáticas em sequência.
- `src/screens/*.jsx`: uma tela por arquivo, com a marcação e a lógica. Foram geradas a partir do design e podem ser editadas.
- `src/lib/dc-logic.js`: base que mantém `this.state` atualizado logo após `setState`.

- Na landing, **"Começar grátis" vai direto para `/app`**. O link "Entrar" abre as telas de acesso.
- `/entrar` e `/onboarding` mostram um aviso fixo de demonstração (`src/lib/SimulationShell.jsx`).

## Assistente (`/app`)

Precisa do backend rodando. O Next repassa `/api/*` para `BACKEND_URL` (padrão `http://localhost:3333`).

```bash
cd backend && npm run local      # banco local; usa a chave do backend/.env
cd frontend && npm run dev
```
"Resetar demo" aparece só em desenvolvimento e com `ADMIN_TOKEN` definido no ambiente do **frontend** (o mesmo valor do backend), em `frontend/.env.local`.

**Continua simulado:** login, onboarding e `/prototipo`.

## Deploy na Vercel

1. Importe o repositório e defina **Root Directory = `frontend`** (Settings > General). Framework: Next.js; build e saída padrão.
2. Em Settings > Environment Variables (Production e Preview), defina:

| Variável | Valor |
|---|---|
| `BACKEND_URL` | URL de produção do backend, sem barra no final (ex.: `https://api.exemplo.com.br`). O `next.config.mjs` repassa `/api/*` para ela; sem isso aponta para `http://localhost:3333` e nada funciona. |
| `NEXT_PUBLIC_SITE_URL` | (opcional) URL pública do site, usada nos links de compartilhamento (Open Graph). Na Vercel cai em `VERCEL_PROJECT_PRODUCTION_URL`. |
| `ADMIN_TOKEN` | (opcional) só para o "Resetar demo"; não defina em produção. |

3. O backend precisa aceitar o domínio da Vercel (CORS/cookies) e servir `/api/*`. O cookie de sessão é `emprio_session`; o `src/proxy.js` redireciona `/app` sem ele para `/entrar`.
4. `BACKEND_URL` é lida no build (rewrites); mudou o valor, faça um novo deploy.
