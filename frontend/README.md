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
| `/app` | Assistente (desktop e celular). `?tela=pendencias`, `das`, `notas`, `avisos`, `servicos`, `conversas`, `ajuda`… abre a seção |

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

**Estado atual: protótipo.** Nenhuma tela chama o `backend/`. Respostas, login, consultas ao gov.br, Pix, emissão de nota e envios à Prefeitura são **simulados**, e os dados são fixos no código.

**Licença do Remotion:** gratuita para indivíduos, organizações sem fins lucrativos e empresas com até 3 funcionários. Acima disso é preciso a licença comercial (https://www.remotion.dev/docs/license).
