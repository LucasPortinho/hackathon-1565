"use client";
import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";
import { useScrollProgress, useReducedMotion, useMediaQuery, clamp, scrollToProgress } from "../lib/motion";
import "./tour.css";

// Tour do produto: no desktop, um palco preso enquanto a rolagem toca três conversas reais do app.
// No celular, sem JS ou com movimento reduzido, cada capítulo aparece com a conversa já completa.

const CHAPTERS = [
  {
    key: "nota",
    step: "Nota",
    title: "Peça a nota em uma frase.",
    text: "O Emprio monta o espelho da NFS-e com os seus dados. Você confere e confirma antes de qualquer registro.",
    window: "Nota para o Condomínio Mar Azul",
    label:
      "Conversa no Emprio: Rafael pede uma nota de R$ 620,00 para o Condomínio Edifício Mar Azul. O Emprio mostra o espelho da NFS-e em rascunho e registra no faturamento depois da confirmação dele.",
  },
  {
    key: "carta",
    step: "Carta",
    title: "Mande a foto da carta.",
    text: "Ele lê a notificação da Prefeitura, explica em português claro e prepara uma minuta de contestação para você revisar.",
    window: "Carta da Prefeitura",
    label:
      "Conversa no Emprio: Rafael envia a foto de uma notificação de ISS da Prefeitura do Rio. O Emprio explica que o ISS do MEI já vai no DAS, que está pago, e prepara uma minuta de contestação de R$ 412,80 com prazo de 22 dias.",
  },
  {
    key: "teto",
    step: "Teto",
    title: "Saiba quanto ainda cabe.",
    text: "O faturamento do ano contra o teto do MEI, com aviso antes de chegar perto.",
    window: "Teto do MEI",
    label:
      "Conversa no Emprio: em 2026 Rafael faturou R$ 64.000,00, 79% do teto do MEI. Ainda cabem R$ 17.000,00, e no ritmo atual o ano fecha em R$ 69.818,18, com alerta de atenção.",
  },
];

// Ponto, dentro de cada capítulo (0..1), em que cada peça da conversa entra.
// data-r = entra; data-r-out = sai (só os três pontinhos de "digitando").

function Typing({ at, out }) {
  return (
    <div className="pt-typing pt-r" data-r={at} data-r-out={out}>
      <i /><i /><i />
    </div>
  );
}

function Card({ title, note, children, className = "", ...rest }) {
  return (
    <div className={`pt-card ${className}`} {...rest}>
      <div className="pt-card-head">
        <span className="pt-card-title">{title}</span>
        <span className="pt-card-note">{note}</span>
      </div>
      {children}
    </div>
  );
}

function Rows({ rows }) {
  return (
    <dl className="pt-rows">
      {rows.map(([k, v]) => (
        <div className="pt-row" key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function ConvoNota() {
  return (
    <>
      <div className="pt-u pt-r" data-r="0">
        <p className="pt-bubble">Emite uma nota de 620 pro Condomínio Mar Azul, troca do quadro de luz</p>
      </div>
      <div className="pt-a">
        <Typing at="0.1" out="0.26" />
        <p className="pt-a-text pt-r" data-r="0.26">
          Preparei o espelho da NFS-e de R$ 620,00 para o Condomínio Edifício Mar Azul. Confira os dados antes de usar.
        </p>
      </div>
      <Card title="Espelho da NFS-e" note="rascunho, não emitido" className="pt-r" data-r="0.4">
        <Rows
          rows={[
            ["Para", "Condomínio Edifício Mar Azul"],
            ["CNPJ do cliente", "60.384.715/0001-17"],
            ["Serviço", "Troca de quadro de distribuição"],
            ["CNAE", "4321-5/00"],
            ["Valor", "R$ 620,00"],
          ]}
        />
        <div className="pt-foot" data-press="0.74" data-done="0.84">
          <div className="pt-btns">
            <span className="pt-btn pt-btn-primary" tabIndex={-1} aria-hidden="true">Registrar no meu faturamento</span>
            <span className="pt-btn pt-btn-ghost" tabIndex={-1} aria-hidden="true">Agora não</span>
          </div>
          <p className="pt-done">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <circle cx="8" cy="8" r="8" fill="currentColor" />
              <path d="M4.6 8.3l2.2 2.2 4.6-4.8" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Registrado com a sua confirmação.
          </p>
        </div>
      </Card>
    </>
  );
}

// Anexo como no app: miniatura, nome do arquivo e tamanho. Sem folha de papel desenhada.
function Paper() {
  return (
    <div className="pt-file">
      <span className="pt-file-thumb" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="m21 16-5-5-9 9" /></svg>
      </span>
      <span className="pt-file-meta"><b>carta-prefeitura.jpg</b><span>Foto · 1,2 MB</span></span>
    </div>
  );
}

function ConvoCarta() {
  return (
    <>
      <div className="pt-u">
        <div className="pt-r" data-r="0.04"><Paper /></div>
        <p className="pt-bubble pt-r" data-r="0.1">Recebi essa carta. O que é isso?</p>
      </div>
      <div className="pt-a">
        <Typing at="0.18" out="0.32" />
        <p className="pt-a-text pt-r" data-r="0.32">
          Boa notícia: você não deve esse valor. O ISS do MEI já vai dentro do DAS, e o seu DAS de setembro está pago.
        </p>
      </div>
      <Card title="Minuta de contestação" note="revise antes de protocolar" className="pt-r" data-r="0.46">
        <Rows
          rows={[
            ["Notificação", "2026/0048213"],
            ["Valor contestado", "R$ 412,80"],
            ["Prazo", "22 dias"],
          ]}
        />
        <div className="pt-more">Ler a minuta completa <span aria-hidden="true">›</span></div>
      </Card>
      <div className="pt-sources pt-r" data-r="0.6">
        <span className="pt-sources-label">Fontes</span>
        <span className="pt-chip">LC 123/2006, art. 18-A</span>
        <span className="pt-chip">Prefeitura do Rio: ISS do MEI</span>
      </div>
    </>
  );
}

function ConvoTeto() {
  return (
    <>
      <div className="pt-u pt-r" data-r="0.04">
        <p className="pt-bubble">Quanto ainda posso faturar esse ano?</p>
      </div>
      <div className="pt-a">
        <Typing at="0.14" out="0.28" />
        <p className="pt-a-text pt-r" data-r="0.28">
          Em 2026 você faturou R$ 64.000,00 e usou 79% do teto. Ainda cabem R$ 17.000,00 até 31 de dezembro.
        </p>
      </div>
      <Card title="Faturamento em 2026" note="teto R$ 81.000,00" className="pt-limit pt-r" data-r="0.42">
        <div className="pt-limit-body">
          <p className="pt-limit-num">R$ 64.000,00</p>
          <div className="pt-meter">
            <div className="pt-meter-track">
              <div className="pt-meter-fill" data-fill-from="0.48" data-fill-to="0.8" />
              <span className="pt-notch" style={{ left: "80%" }} />
              <span className="pt-notch" style={{ left: "95%" }} />
            </div>
            <div className="pt-meter-labels">
              <span style={{ left: "80%" }}>80%</span>
              <span style={{ left: "95%" }}>95%</span>
            </div>
          </div>
          <p className="pt-limit-line">
            No ritmo atual, o ano fecha em R$ 69.818,18 <span className="pt-warn">(atenção)</span>
          </p>
        </div>
      </Card>
    </>
  );
}

const CONVOS = [ConvoNota, ConvoCarta, ConvoTeto];

function TopBar({ children }) {
  return (
    <div className="pt-bar" aria-hidden="true">
      <span className="pt-bar-brand"><Logo size={22} /> emprio</span>
      <span className="pt-bar-sep" />
      <span className="pt-bar-title">{children}</span>
      <span className="pt-bar-avatar">RS</span>
    </div>
  );
}

function Composer() {
  return (
    <div className="pt-composer" aria-hidden="true">
      <span className="pt-composer-field">Escreva para o Emprio</span>
      <span className="pt-composer-send">
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
    </div>
  );
}

/** Janela estática: conversa completa (celular, sem JS, movimento reduzido). */
function StaticWindow({ chapter, index }) {
  const Convo = CONVOS[index];
  return (
    <div className="pt-window" role="img" aria-label={chapter.label}>
      <TopBar>{chapter.window}</TopBar>
      <div className="pt-body" aria-hidden="true">
        <div className="pt-convo"><Convo /></div>
      </div>
      <Composer />
    </div>
  );
}

const HEADING = "Uma conversa. Três problemas a menos.";

export default function ProductTour() {
  const sectionRef = useRef(null);
  const isDesktop = useMediaQuery("(min-width: 960px)");
  const reduced = useReducedMotion();
  const pinned = !reduced; // também no celular: o palco preso funciona em qualquer largura
  void isDesktop;
  const [chapter, setChapter] = useState(0);

  const chRef = useRef(0);
  const lastP = useRef(0);
  const live = useRef(false);
  const tracks = useRef([]); // por capítulo: { layer, track, items, foot, fill, shift }
  const bars = useRef([]);

  // Liga as peças do palco preso: elementos que entram, medidas para a conversa "subir" como num chat real.
  useEffect(() => {
    if (!pinned) return;
    const sec = sectionRef.current;
    const layers = [...sec.querySelectorAll(".pt-layer")];
    tracks.current = layers.map((layer) => {
      const track = layer.querySelector(".pt-convo");
      return {
        layer,
        track,
        items: [...track.querySelectorAll(".pt-r")].map((el) => ({
          el,
          at: parseFloat(el.dataset.r),
          out: el.dataset.rOut ? parseFloat(el.dataset.rOut) : Infinity,
          on: false,
          bottom: 0,
        })),
        foot: track.querySelector(".pt-foot"),
        fill: track.querySelector(".pt-meter-fill"),
        shift: null,
        pressed: false,
        done: false,
        fillV: -1,
      };
    });
    bars.current = [...sec.querySelectorAll(".pt-step-fill")];

    // Posição vertical (fim) de cada peça dentro da trilha, sem contar transforms.
    const offsetIn = (el, root) => {
      let y = 0, n = el;
      while (n && n !== root) { y += n.offsetTop; n = n.offsetParent; }
      return y;
    };
    const measure = () => {
      tracks.current.forEach((t) => {
        const padB = parseFloat(getComputedStyle(t.track).paddingBottom) || 0;
        t.height = t.track.offsetHeight - padB;
        t.items.forEach((it) => { it.bottom = offsetIn(it.el, t.track) + it.el.offsetHeight; });
        t.shift = null;
      });
      apply(lastP.current);
    };
    const ro = new ResizeObserver(measure);
    tracks.current.forEach((t) => ro.observe(t.track));
    measure();
    return () => { ro.disconnect(); tracks.current = []; bars.current = []; };
  }, [pinned]);

  function apply(p) {
    lastP.current = p;
    const sec = sectionRef.current;
    if (!sec) return;
    const ch = Math.min(2, Math.floor(p * 3));
    if (ch !== chRef.current) { chRef.current = ch; setChapter(ch); }
    const isLive = p > 0 && p < 1;
    if (isLive !== live.current) { live.current = isLive; sec.toggleAttribute("data-live", isLive); }

    tracks.current.forEach((t, i) => {
      const l = clamp(p * 3 - i);
      if (bars.current[i]) bars.current[i].style.transform = `scaleX(${l})`;

      let bottom = 0;
      t.items.forEach((it) => {
        const on = l >= it.at && l < it.out;
        if (on !== it.on) { it.on = on; it.el.classList.toggle("is-in", on); }
        if (on) bottom = Math.max(bottom, it.bottom);
      });
      // A última peça visível fica rente ao fundo da janela, como num chat.
      const shift = Math.max(0, Math.round(t.height - bottom));
      if (shift !== t.shift) { t.shift = shift; t.track.style.transform = `translate3d(0, ${shift}px, 0)`; }

      if (t.foot) {
        const pressed = l >= parseFloat(t.foot.dataset.press) && l < parseFloat(t.foot.dataset.done);
        const done = l >= parseFloat(t.foot.dataset.done);
        if (pressed !== t.pressed) { t.pressed = pressed; t.foot.classList.toggle("is-pressed", pressed); }
        if (done !== t.done) { t.done = done; t.foot.classList.toggle("is-done", done); }
      }
      if (t.fill) {
        const a = parseFloat(t.fill.dataset.fillFrom), b = parseFloat(t.fill.dataset.fillTo);
        const v = Math.round(clamp((l - a) / (b - a)) * 1000) / 1000;
        if (v !== t.fillV) { t.fillV = v; t.fill.style.transform = `scaleX(${0.79 * v})`; }
      }
    });
  }

  useScrollProgress(sectionRef, apply, { mode: "pinned", enabled: pinned });

  const goTo = (i) => {
    const sec = sectionRef.current;
    if (sec) scrollToProgress(sec, (i + 0.9) / 3);
  };

  const stateOf = (i) => (i === chapter ? "active" : i < chapter ? "before" : "after");

  return (
    <section
      ref={sectionRef}
      id="pratica"
      className="pt"
      aria-labelledby="pt-title"
      data-pinned={pinned ? "" : undefined}
      data-chapter={pinned ? chapter : undefined}
    >
      {pinned ? (
        <div className="pt-stage">
          <div className="pt-grid">
            <div className="pt-left">
              <h2 id="pt-title" className="pt-h2">{HEADING}</h2>
              <div className="pt-chapters">
                {CHAPTERS.map((c, i) => (
                  <div className="pt-ch" key={c.key} data-state={stateOf(i)}>
                    <h3 className="pt-h3">{c.title}</h3>
                    <p className="pt-p">{c.text}</p>
                  </div>
                ))}
              </div>
              <div className="pt-steps">
                {CHAPTERS.map((c, i) => (
                  <button
                    key={c.key}
                    type="button"
                    className="pt-step"
                    aria-current={i === chapter ? "step" : undefined}
                    aria-label={`Ir para: ${c.title}`}
                    onClick={() => goTo(i)}
                  >
                    <span className="pt-step-bar"><span className="pt-step-fill" /></span>
                    <span className="pt-step-label">{c.step}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="pt-right">
              <div className="pt-window pt-window-live">
                <TopBar>
                  <span className="pt-titles">
                    {CHAPTERS.map((c, i) => (
                      <span className="pt-title-layer" key={c.key} data-state={stateOf(i)}>{c.window}</span>
                    ))}
                  </span>
                </TopBar>
                <div className="pt-body">
                  {CHAPTERS.map((c, i) => {
                    const Convo = CONVOS[i];
                    return (
                      <div className="pt-layer" key={c.key} data-state={stateOf(i)} role="img" aria-label={c.label}>
                        <div className="pt-convo" aria-hidden="true"><Convo /></div>
                      </div>
                    );
                  })}
                </div>
                <Composer />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="pt-static">
          <h2 id="pt-title" className="pt-h2">{HEADING}</h2>
          <ol className="pt-list">
            {CHAPTERS.map((c, i) => (
              <li className="pt-item" key={c.key}>
                <div className="pt-item-text">
                  <h3 className="pt-h3">{c.title}</h3>
                  <p className="pt-p">{c.text}</p>
                </div>
                <StaticWindow chapter={c} index={i} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
