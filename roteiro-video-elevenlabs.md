# Emprio: roteiro do vídeo de demo (ElevenLabs, Google Flow e Remotion)

Duração estimada: 52 a 57 s (limite de 60 s). Gere o áudio primeiro para medir e ajuste os cortes da tela a ele.

Os textos abaixo estão escritos para a voz: números por extenso e siglas como se pronunciam. **Não use esta grafia nas legendas** (veja a última seção).

## Configuração no ElevenLabs

- Modelo: **Eleven Multilingual v2** (aceita a tag `<break>`; o v3 não aceita)
- Voz: uma voz nativa de português do Brasil, da Voice Library, em tom de conversa
- Stability: 50% · Similarity: 75% · Style: 0% · Speed: 1.0

## Texto completo (para gerar de uma vez)

```
Um milhão, oitocentos e oitenta mil meis no Rio. Quase metade já atrasou o imposto. Em janeiro, as regras mudam. <break time="0.5s" />

O Emprio é o assistente que resolve a burocracia do mei, numa conversa. <break time="0.6s" />

O mei pede a nota em uma frase. O Emprio monta o espelho com os dados dele, e confere a soma, o cê ene pê jota, e se a atividade é permitida. <break time="0.8s" />

Nada é registrado sem o ok dele. E o faturamento do ano já se atualiza. <break time="0.8s" />

Chegou uma carta da prefeitura? Ele explica, calcula o prazo e prepara a minuta de contestação, com a base legal conferida. <break time="0.8s" />

E avisa antes de estourar o teto, ou de vencer o das. <break time="0.8s" />

A i á propõe. <break time="0.3s" /> O código confere. <break time="0.3s" /> O mei decide. <break time="0.8s" />

Emprio. <break time="0.3s" /> Menos burocracia, mais tempo pro seu trabalho.
```

## Por bloco (recomendado, facilita sincronizar)

Gere um áudio por bloco (`01.mp3` a `08.mp3`), com a mesma voz e configuração. No Remotion, a duração de cada áudio define a duração da cena.

| # | Tempo-alvo | Tela | Texto para o ElevenLabs |
|---|---|---|---|
| 1 | 0–7 s | Landing: "Menos burocracia. Mais tempo pro seu trabalho." | Um milhão, oitocentos e oitenta mil meis no Rio. Quase metade já atrasou o imposto. Em janeiro, as regras mudam. |
| 2 | 7–12 s | Entra em `/app`, já logado | O Emprio é o assistente que resolve a burocracia do mei, numa conversa. |
| 3 | 12–25 s | Cola o pedido do Condomínio Mar Azul e aparece o espelho da NFS-e | O mei pede a nota em uma frase. O Emprio monta o espelho com os dados dele, e confere a soma, o cê ene pê jota, e se a atividade é permitida. |
| 4 | 25–31 s | Botão de confirmar, registro e teto atualizado | Nada é registrado sem o ok dele. E o faturamento do ano já se atualiza. |
| 5 | 31–42 s | Cola a notificação de ISS e aparecem explicação, prazo e minuta | Chegou uma carta da prefeitura? Ele explica, calcula o prazo e prepara a minuta de contestação, com a base legal conferida. |
| 6 | 42–47 s | Termômetro do teto e projeção, ou alerta do DAS | E avisa antes de estourar o teto, ou de vencer o das. |
| 7 | 47–52 s | Fonte ou histórico de decisões da resposta | A i á propõe. O código confere. O mei decide. |
| 8 | 52–57 s | Logo do Emprio | Emprio. Menos burocracia, mais tempo pro seu trabalho. |

## Ouça antes de aprovar

Se a pronúncia sair errada, troque a grafia e gere de novo só o bloco.

| Termo | Deve soar | Alternativas para testar |
|---|---|---|
| mei / meis | rima com "lei" / "leis" | `mêi`, `mêis` |
| das | "dás" (a guia do imposto) | `dáz`, `DAS` |
| i á | "i-á" (IA) | `I.A.`, `inteligência artificial` (alonga o bloco) |
| cê ene pê jota | CNPJ soletrado, sem pausas longas | `CNPJ` |
| Emprio | como a equipe fala o nome | `Êmprio` ou `Emprío`, conforme o caso |
| ok | "oquêi" | `okay` |

Se passar de 58 s, aumente o Speed para 1.05 antes de cortar texto.

## Texto das legendas

1. 1,88 milhão de MEIs no Rio. Quase metade já atrasou o imposto. Em janeiro, as regras mudam.
2. O Emprio é o assistente que resolve a burocracia do MEI, numa conversa.
3. O MEI pede a nota em uma frase. O Emprio monta o espelho com os dados dele e confere soma, CNPJ e se a atividade é permitida.
4. Nada é registrado sem o ok dele. E o faturamento do ano já se atualiza.
5. Chegou uma carta da prefeitura? Ele explica, calcula o prazo e prepara a minuta de contestação, com a base legal conferida.
6. E avisa antes de estourar o teto ou de vencer o DAS.
7. A IA propõe, o código confere, o MEI decide.
8. Emprio. Menos burocracia, mais tempo pro seu trabalho.

## Quem faz o quê

| Ferramenta | Papel |
|---|---|
| ElevenLabs | Narração, um MP3 por bloco |
| Gravação de tela | Tudo o que mostra o produto, gravado no deploy |
| Google Flow | Só cenas de apoio com pessoas e ambiente |
| Remotion | Montagem, animações, textos, logo, legendas e export (substitui o CapCut do PDF) |

**Regra:** o app que aparece no vídeo é sempre gravação real. Não gere telas no Flow nem recrie a interface no Remotion. Zoom, recorte e destaque sobre a gravação podem. Textos e logo vêm do Remotion, porque vídeo gerado por IA costuma deformar letras.

## Storyboard

| # | Imagem de base | Animação no Remotion |
|---|---|---|
| 1 | `flow/abertura.mp4` (cerca de 4,5 s), depois `rec/01-landing.mp4` | "1,88 milhão" entra grande, com contagem. Depois "Quase metade já atrasou o imposto" e "Em janeiro, as regras mudam". Corte para a landing na última frase |
| 2 | `rec/02-app.mp4` | A gravação entra numa moldura de janela sobre o fundo papel, subindo de leve |
| 3 | `rec/03-nota.mp4` | Zoom no texto colado. No espelho, três selos entram junto com a fala: Soma, CNPJ, Atividade permitida. Só mostre o que o app de fato conferiu |
| 4 | `rec/04-confirmar.mp4` | Zoom no botão, anel no clique, depois zoom no teto atualizado |
| 5 | `rec/05-carta.mp4` | Três destaques em sequência: explicação, prazo, minuta |
| 6 | `rec/06-teto.mp4` | Aproximação lenta no termômetro ou no alerta do DAS |
| 7 | `rec/07-fontes.mp4` | Gravação escurecida e três linhas entrando uma por vez: "A IA propõe." "O código confere." "O MEI decide." |
| 8 | Sem gravação | O quadrado laranja aparece, a linha do logo se desenha, e entram o nome e a frase final |

Se a abertura com o Flow não ficar boa, use só a landing, como no PDF. A abertura gerada por IA é uma mudança em relação ao roteiro original.

## Google Flow: prompts

Gere em 16:9. Use apenas o trecho necessário de cada clipe e deixe o áudio dele mudo. Os prompts estão em inglês.

**Abertura (bloco 1)**

```
Cinematic documentary shot, a Brazilian electrician in his thirties working on an electrical panel in a residential building in Rio de Janeiro. He pauses and glances at his phone with a slightly worried expression. Warm natural afternoon light, shallow depth of field, slow push-in, realistic, muted warm colors with a subtle orange accent. The phone screen faces away from the camera. Empty space on the left side of the frame. No text, no logos, no captions.
```

**Apoio opcional (antes do bloco 5, até 1,5 s)**

```
Close-up of a Brazilian electrician's hands opening a plain official envelope on a workbench with tools, in Rio de Janeiro. Warm natural light, shallow depth of field, slow camera movement, realistic documentary style. The paper is out of focus. No readable text, no logos, no seals.
```

- Para manter a mesma pessoa nos dois clipes, use a mesma imagem de referência.
- Rafael é uma persona: não apresente o clipe como depoimento de um cliente real. Vale colocar um aviso pequeno, "cena ilustrativa gerada por IA", e conferir se o regulamento diz algo sobre isso.
- O apoio opcional reduz o tempo da carta. Só use se o resultado continuar legível.

## Remotion: especificação

**Formato:** 1920×1080, 30 fps, MP4 (H.264).

**Projeto:** pasta `video/` separada, na raiz do repositório, para não misturar com o app.

```
video/public/
  audio/  01.mp3 … 08.mp3
  rec/    01-landing.mp4 … 07-fontes.mp4
  flow/   abertura.mp4, envelope.mp4
```

**Tempo:** cada bloco é uma `<Series.Sequence>`. Calcule a duração em `calculateMetadata`: duração do áudio mais 0,3 s de respiro (0,8 s depois do bloco 4). A soma não pode passar de 60 s. Os tempos das tabelas são só estimativas.

**Gravações:** grave um arquivo por cena. Corte as esperas da IA, sem cortar o resultado nem a confirmação. Se a gravação for menor que o áudio, segure o último quadro. Converta para 30 fps constantes antes de importar, para evitar falta de sincronia:

```
ffmpeg -i entrada.mov -r 30 -c:v libx264 -crf 18 -pix_fmt yuv420p -an saida.mp4
```

**Identidade** (de `frontend/src/design/tokens.css`):

| Item | Valor |
|---|---|
| Fundo | `#F7F5F0` |
| Texto | `#121110` |
| Laranja | `#CB491A`, um destaque por tela |
| Verde dos selos | `#157347`, sempre com texto |
| Fontes | Geist e Geist Mono, números com `tabular-nums` |
| Curva | `Easing.bezier(0.16, 1, 0.3, 1)`, sem efeito de quique |
| Durações | entradas de 18 quadros (0,6 s); títulos de 27 (0,9 s) |
| Logo | `frontend/src/design/Logo.jsx`: desenhe a `LOGO_LINE` com `evolvePath`, de `@remotion/paths` |

**Legendas:** use o texto de "Texto das legendas", na parte de baixo, dividido em trechos de até duas linhas. Confira se não cobrem botões nem valores. Nos blocos 1 e 7, o texto grande já cumpre esse papel, então não repita a legenda.
