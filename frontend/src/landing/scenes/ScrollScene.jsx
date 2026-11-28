"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Stage from "./Stage";
import { SCENES } from "./config";
import { scrollToProgress, useReducedMotion, useScrollProgress, useMediaQuery } from "../lib/motion";

/**
 * Cena presa à tela cujo quadro do Remotion acompanha a rolagem (avança e volta).
 * `chapters`: [{ at, title, text, still, tab, tone }]. `at` é o progresso em que o capítulo começa.
 * Sem JavaScript, com movimento reduzido ou em telas baixas, vira uma sequência estática.
 */
export default function ScrollScene({ id, className = "", theme, scene, length, chapters, label, tabs = false, intro }) {
  const { frames } = SCENES[scene];
  const section = useRef(null);
  const player = useRef(null);
  const progress = useRef(0);
  const reduced = useReducedMotion();
  const short = useMediaQuery("(max-height: 520px)");
  const isStatic = reduced || short;
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => setReady(true), []);

  const seek = useCallback(() => {
    const frame = Math.round(progress.current * (frames - 1));
    if (player.current && player.current.getCurrentFrame() !== frame) player.current.seekTo(frame);
  }, [frames]);

  // O Player chega depois (carregamento sob demanda): assim que a ref é preenchida, vai ao quadro certo.
  const setPlayer = useCallback((instance) => { player.current = instance; if (instance) requestAnimationFrame(seek); }, [seek]);

  useScrollProgress(section, (p) => {
    progress.current = p;
    seek();
    section.current.style.setProperty("--p", p.toFixed(4));
    let i = 0;
    chapters.forEach((c, k) => { if (p >= c.at) i = k; });
    setActive(i);
    const end = chapters[i + 1]?.at ?? 1;
    section.current.style.setProperty("--chapter", Math.min(1, Math.max(0, (p - chapters[i].at) / (end - chapters[i].at))).toFixed(3));
  }, { enabled: ready && !isStatic });

  // O servidor já entrega o layout preso (a altura não muda ao hidratar, e as âncoras caem no lugar certo).
  // Sem JavaScript, o <noscript> da landing empilha os capítulos.
  const mode = ready && isStatic ? "static" : "pinned";
  return (
    <section id={id} ref={section} className={`scene ${className}`} data-mode={mode} data-theme={theme} data-tone={chapters[active].tone}
      style={mode === "pinned" ? { height: `${length}vh` } : undefined}>
      <div className="scene-sticky">
        <div className="scene-copy">
          {intro}
          <ol className="chapters">
            {chapters.map((c, i) => (
              <li key={c.title} className="chapter" data-active={i === active} data-past={i < active}>
                <h3>{c.title}</h3>
                {c.text ? <p>{c.text}</p> : null}
                {mode === "static" ? (
                  <div className="chapter-still"><Stage label={c.alt ?? c.title} scene={scene} still={c.still} /></div>
                ) : null}
              </li>
            ))}
          </ol>
          {tabs && mode === "pinned" ? (
            <div className="scene-tabs" role="group" aria-label="Ir para a demonstração">
              {chapters.map((c, i) => (
                <button key={c.tab} type="button" aria-current={i === active ? "step" : undefined} data-past={i < active}
                  onClick={() => scrollToProgress(section.current, c.jump)}>
                  <span>{c.tab}</span><i aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {mode !== "static" ? (
          <div className="scene-stage"><Stage label={label} scene={scene} playerRef={setPlayer} initialFrame={0} /></div>
        ) : null}
      </div>
    </section>
  );
}
