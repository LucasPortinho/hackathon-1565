// Vídeo de demo do Emprio (51 s). Os tempos vêm da narração (ElevenLabs), medidos palavra a palavra.
// Dentro de cada <Sequence>, os tempos são relativos ao início da cena.
import React from "react";
import { AbsoluteFill, Audio, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { evolvePath } from "@remotion/paths";
import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist/700.css";
import "@fontsource/geist-mono/400.css";
import { C, EASE, FONT, s } from "./theme";
import { Cam, Caption, Click, FadeIn, Mark, Rec, useRise } from "./components";


// Início de cada cena, em segundos do vídeo.
const T = { abertura: 0, landing: 8.55, app: 10.6, nota: 13.55, teto: 26.1, carta: 28.7, alerta: 36.65, decide: 40.4, logo: 44.5, fim: 51 };
export const DURATION = s(T.fim);

const Scene: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => (
  <Sequence from={s(from)} durationInFrames={s(to) - s(from)}>{children}</Sequence>
);

// ── 1. Abertura: cena do Google Flow + o número que abre a história ─────────────
const Abertura: React.FC = () => {
  const f = useCurrentFrame();
  const n = interpolate(f, [s(0.1), s(1.6)], [0, 1.88], { easing: EASE, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stat = useRise(0.05, 30, 22);
  const l2 = useRise(3.7);
  const l3 = useRise(6.4);
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <OffthreadVideo src={staticFile("flow/abertura.mp4")} muted playbackRate={0.93} style={{ width: 1920, height: 1080, objectFit: "cover" }} />
      {/* Película escura à esquerda, só para o texto ficar legível sobre a imagem. */}
      <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(18,17,16,.82) 0%, rgba(18,17,16,.55) 38%, rgba(18,17,16,0) 62%)" }} />
      <div style={{ position: "absolute", left: 120, top: 250, color: C.nightText, fontFamily: FONT, width: 1100 }}>
        <div style={stat}>
          <div style={{ fontSize: 140, fontWeight: 600, letterSpacing: "-0.055em", lineHeight: 0.95, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
            {n.toFixed(2).replace(".", ",")} milhão
          </div>
          <div style={{ fontSize: 52, fontWeight: 500, letterSpacing: "-0.02em", marginTop: 18 }}>de MEIs no Rio.</div>
        </div>
        <div style={{ ...l2, fontSize: 52, fontWeight: 500, letterSpacing: "-0.02em", marginTop: 44 }}>Quase metade já atrasou o imposto.</div>
        <div style={{ ...l3, fontSize: 52, fontWeight: 500, letterSpacing: "-0.02em", marginTop: 14 }}>
          Em janeiro, <span style={{ color: C.brandLight }}>as regras mudam.</span>
        </div>
      </div>
      <div style={{ position: "absolute", right: 40, bottom: 30, color: "rgba(244,242,236,.7)", font: `400 20px ${FONT}` }}>Cena ilustrativa gerada por IA</div>
    </AbsoluteFill>
  );
};

// ── 7. A IA propõe, o código confere, o MEI decide ──────────────────────────────
const Decide: React.FC = () => {
  const l1 = useRise(0.1, 30); const l2 = useRise(1.4, 30); const l3 = useRise(2.88, 30);
  const win = useRise(0, 40, 24);
  const line = { fontSize: 84, fontWeight: 600, letterSpacing: "-0.05em", lineHeight: 1.08 } as const;
  // Recorte da gravação: o cartão "Conferências do assistente" da tela Conta (x 418–1826, y 340–700).
  const crop = { x: 410, y: 336, w: 1424, h: 372 }; const k = 0.56;
  return (
    <AbsoluteFill style={{ background: C.paper, fontFamily: FONT, color: C.ink }}>
      <div style={{ position: "absolute", left: 120, top: 360 }}>
        <div style={{ ...line, ...l1 }}>A IA propõe.</div>
        <div style={{ ...line, ...l2 }}>O código confere.</div>
        <div style={{ ...line, ...l3 }}>O MEI <span style={{ color: C.brand }}>decide.</span></div>
      </div>
      <div style={{ ...win, position: "absolute", right: 110, top: 420, width: crop.w * k, height: crop.h * k, overflow: "hidden",
        borderRadius: 22, border: `1px solid ${C.line}`, background: C.surface, boxShadow: "0 2px 4px rgba(18,17,16,.04), 0 30px 70px -20px rgba(18,17,16,.22)" }}>
        <div style={{ position: "absolute", left: -crop.x * k, top: -crop.y * k, width: 1920 * k, height: 1080 * k }}>
          <div style={{ width: 1920, height: 1080, transform: `scale(${k})`, transformOrigin: "0 0" }}>
            <Rec from={57.2} />
            <Mark x={420} y={512} w={1404} h={56} at={1.4} r={8} />
          </div>
        </div>
      </div>
      <div style={{ ...win, position: "absolute", right: 110, top: 420 + crop.h * k + 18, font: `400 22px ${FONT}`, color: C.faint }}>
        Tela Conta do app: o que o código conferiu e barrou nas respostas da IA.
      </div>
    </AbsoluteFill>
  );
};

// ── 8. Logo ─────────────────────────────────────────────────────────────────────
const LOGO_LINE = "M0 15.6C3.2 14.6 5.6 9.3 8.7 9.3C11.8 9.3 13.6 18.95 19.5 18.95H32";
const Logo: React.FC = () => {
  const f = useCurrentFrame();
  const sq = interpolate(f, [0, 18], [0.6, 1], { easing: EASE, extrapolateRight: "clamp" });
  const sqo = interpolate(f, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const draw = interpolate(f, [8, 38], [0, 1], { easing: EASE, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const { strokeDasharray, strokeDashoffset } = evolvePath(draw, LOGO_LINE);
  const name = useRise(0.55, 20); const tag = useRise(1.0, 20);
  return (
    <AbsoluteFill style={{ background: C.paper, alignItems: "center", justifyContent: "center", fontFamily: FONT, color: C.ink }}>
      <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
        <svg viewBox="0 0 32 32" width={168} height={168} style={{ transform: `scale(${sq})`, opacity: sqo }}>
          <rect width="32" height="32" rx="7.5" fill={C.brand} />
          <path d={LOGO_LINE} fill="none" stroke="#fff" strokeWidth="1.1" strokeDasharray={strokeDasharray} strokeDashoffset={strokeDashoffset} />
        </svg>
        <div style={{ ...name, fontSize: 150, fontWeight: 600, letterSpacing: "-0.055em" }}>emprio</div>
      </div>
      <div style={{ ...tag, marginTop: 48, fontSize: 60, fontWeight: 600, letterSpacing: "-0.04em" }}>
        Menos burocracia. <span style={{ color: C.brand }}>Mais tempo</span> pro seu trabalho.
      </div>
    </AbsoluteFill>
  );
};

// ── Linha do tempo ──────────────────────────────────────────────────────────────
export const Demo: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper }}>
    <Audio src={staticFile("audio/narracao.mp3")} />

    <Scene from={T.abertura} to={T.landing}><Abertura /></Scene>

    {/* 2. Landing e entrada no app */}
    <Scene from={T.landing} to={T.app}>
      <FadeIn><Cam keys={[{ t: 0, x: 960, y: 540, z: 1 }, { t: 2.05, x: 760, y: 520, z: 1.06 }]}><Rec from={1.6} /></Cam></FadeIn>
    </Scene>
    <Scene from={T.app} to={T.nota}>
      <FadeIn><Cam keys={[{ t: 0, x: 960, y: 540, z: 1 }, { t: 2.9, x: 1128, y: 440, z: 1.18 }]}><Rec from={6.7} /></Cam></FadeIn>
    </Scene>

    {/* 3–4. Nota e confirmação */}
    {/* Pedido digitado e envio (gravação: tempos de rec/nota.mp4) */}
    <Scene from={T.nota} to={16.5}>
      <FadeIn>
        <Cam keys={[{ t: 0, x: 1128, y: 420, z: 1.3 }, { t: 2.95, x: 1160, y: 430, z: 1.38 }]}>
          <Rec take="nota" from={1.55} />
          <Click x={1495} y={474} at={4.37 - 1.55} />
        </Cam>
      </FadeIn>
    </Scene>
    {/* Espelho conferido: cada linha acende quando a narração fala dela (espera da IA cortada) */}
    <Scene from={16.5} to={23.25}>
      <FadeIn frames={5}>
        <Cam keys={[{ t: 0, x: 1100, y: 420, z: 1.2 }, { t: 1.0, x: 1030, y: 500, z: 1.45 }, { t: 6.75, x: 1030, y: 505, z: 1.5 }]}>
          <Rec take="nota" from={11.7} />
          <Mark x={712} y={328} w={634} h={40} at={1.4} until={2.85} r={8} />
          <Mark x={712} y={551} w={634} h={40} at={2.85} until={3.7} r={8} />
          <Mark x={712} y={372} w={634} h={40} at={3.7} until={5.2} r={8} />
          <Mark x={712} y={507} w={634} h={40} at={5.2} r={8} />
        </Cam>
      </FadeIn>
    </Scene>
    {/* Confirmação do MEI */}
    <Scene from={23.25} to={T.teto}>
      <FadeIn frames={5}>
        <Cam keys={[{ t: 0, x: 1030, y: 640, z: 1.55 }, { t: 2.85, x: 1040, y: 650, z: 1.6 }]}>
          <Rec take="nota" from={18.6} />
          <Click x={966} y={761} at={19.26 - 18.6} />
        </Cam>
      </FadeIn>
    </Scene>

    {/* 4. Faturamento do ano no Painel */}
    <Scene from={T.teto} to={T.carta}>
      <FadeIn>
        <Cam keys={[{ t: 0, x: 1180, y: 520, z: 1.05 }, { t: 1.2, x: 1508, y: 516, z: 1.6 }]}>
          <Rec take="nota" from={22.9} />
          <Mark x={1270} y={430} w={480} h={180} at={1.1} />
        </Cam>
      </FadeIn>
    </Scene>

    {/* 5. Carta da prefeitura */}
    <Scene from={T.carta} to={30.75}>
      <FadeIn>
        <Cam keys={[{ t: 0, x: 1128, y: 430, z: 1.22 }, { t: 2.05, x: 1150, y: 440, z: 1.3 }]}>
          <Rec from={17.75} />
          <Click x={1495} y={560} at={19.58 - 17.75} />
        </Cam>
      </FadeIn>
    </Scene>
    <Scene from={30.75} to={31.95}>
      <Cam keys={[{ t: 0, x: 1100, y: 330, z: 1.2 }, { t: 1.2, x: 1100, y: 320, z: 1.25 }]}><Rec from={33.0} /></Cam>
    </Scene>
    <Scene from={31.95} to={34.6}>
      <FadeIn frames={5}>
        <Cam keys={[{ t: 0, x: 1030, y: 300, z: 1.45 }, { t: 2.65, x: 1030, y: 290, z: 1.5 }]}>
          <Rec from={37.9} />
          <Mark x={712} y={308} w={634} h={42} at={0.05} until={1.0} r={8} />
          <Mark x={712} y={176} w={634} h={44} at={0.95} r={8} />
        </Cam>
      </FadeIn>
    </Scene>
    <Scene from={34.6} to={T.alerta}>
      <FadeIn frames={5}>
        <Cam keys={[{ t: 0, x: 1030, y: 560, z: 1.35 }, { t: 2.05, x: 1030, y: 540, z: 1.42 }]}><Rec from={42.25} /></Cam>
      </FadeIn>
    </Scene>

    {/* 6. Avisos: teto e DAS */}
    <Scene from={T.alerta} to={T.decide}>
      <FadeIn>
        <Cam keys={[
          { t: 0, x: 960, y: 540, z: 1 }, { t: 0.8, x: 1508, y: 516, z: 1.5 }, { t: 2.3, x: 1508, y: 516, z: 1.5 },
          { t: 2.8, x: 1000, y: 160, z: 1.45 }, { t: 3.75, x: 1000, y: 160, z: 1.45 },
        ]}>
          <Rec take="nota" from={22.9} />
          <Mark x={1290} y={445} w={140} h={140} at={1.0} until={2.4} r={70} />
          <Mark x={500} y={124} w={1250} h={62} at={2.75} r={8} />
        </Cam>
      </FadeIn>
    </Scene>

    <Scene from={T.decide} to={T.logo}><FadeIn><Decide /></FadeIn></Scene>
    <Scene from={T.logo} to={T.fim}><Logo /></Scene>

    {/* Legendas (blocos 2 a 6; nos outros, o texto grande já está na tela). Tempos absolutos. */}
    <Caption from={8.76} to={13.5} text="O Emprio é o assistente que resolve a burocracia do MEI, numa conversa." />
    <Caption from={13.72} to={15.85} text="O MEI pede a nota em uma frase." />
    <Caption from={15.96} to={19.3} text="O Emprio monta o espelho com os dados dele" />
    <Caption from={19.3} to={23.2} text="e confere soma, CNPJ e se a atividade é permitida." />
    <Caption from={23.32} to={26.05} text="Nada é registrado sem o ok dele." />
    <Caption from={26.2} to={28.6} text="E o faturamento do ano já se atualiza." />
    <Caption from={28.84} to={30.55} text="Chegou uma carta da prefeitura?" />
    <Caption from={30.68} to={33.9} text="Ele explica, calcula o prazo e prepara a minuta" />
    <Caption from={33.9} to={36.6} text="de contestação, com a base legal conferida." />
    <Caption from={36.72} to={40.3} text="E avisa antes de estourar o teto ou de vencer o DAS." />
  </AbsoluteFill>
);
