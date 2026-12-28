import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { MonitorPlay, Maximize2, X } from "lucide-react";
import { arena, directional, roleNames } from "../data";
import { tips } from "../engine/tips";
import type { Match, Preferences, Result } from "../types";
import { Decision, Difference, DuelGrid, matrixRows } from "./LiveAnalysis";
import { Avatar, Hint } from "./common";
import { Button } from "./ui/button";

type Props = {
  p: Preferences;
  m: Match;
  ranking: Result[];
  current?: Result;
  active?: Result;
};
function Board({
  p,
  m,
  ranking,
  current,
  active,
  win,
}: { win: Window } & Props) {
  const top = ranking[0];
  const field = arena(m.map);
  const focus = active ?? current;
  const notes = focus && tips(focus, p, m);
  const [fullError, fail] = useState(false);
  return (
    <div className="board">
      <div className="board-heading">
        <img src="/mark.svg" alt="" />
        <h2>
          {field?.name ?? "Mapa desconocido"}{" "}
          {directional(field) && " · " + m.side}{" "}
          {m.section && " · " + m.section}
        </h2>
        <span>
          {roleNames[p.role]} · {p.format}v{p.format}
        </span>
        {fullError && <small>Usa F11 para ampliar</small>}
        <Button
          aria-label="Pantalla completa"
          size="icon"
          onClick={async () => {
            try {
              if (win.document.fullscreenElement)
                await win.document.exitFullscreen();
              else await win.document.documentElement.requestFullscreen();
            } catch {
              fail(true);
            }
          }}
        >
          <Maximize2 />
        </Button>
        <Button
          aria-label="Cerrar pantalla"
          size="icon"
          onClick={() => win.close()}
        >
          <X />
        </Button>
      </div>
      <div className="board-body">
        <div className="board-ranking">
          {top ? (
            <>
              <div
                className="board-top"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg,#101929 0%,#101929bf 35%,transparent 82%),url(/art/" +
                    top.hero.id +
                    ".jpg)",
                }}
              >
                <small>
                  Mejor elección · Confianza {top.confidence.toLowerCase()}
                </small>
                <h2>{top.hero.name}</h2>
                <strong>
                  {top.score}
                  <small>/100</small>
                </strong>
                <Difference row={top} current={current} />
              </div>
              {ranking.slice(1).map((row, i) => (
                <div className="board-row" key={row.hero.id}>
                  <span>#{i + 2}</span>
                  <Avatar id={row.hero.id} />
                  <h3>{row.hero.name}</h3>
                  <Difference row={row} current={current} />
                  <b>{row.score}</b>
                </div>
              ))}
            </>
          ) : (
            <p>Sin favoritos disponibles para este rol.</p>
          )}
          {current && (
            <Decision top={top} current={current} charge={m.charge} />
          )}
        </div>
        <div className="panel board-guide">
          <h3>Enfrentamientos</h3>
          <DuelGrid
            key={focus?.hero.id}
            rows={matrixRows(ranking, current)}
            current={current}
            initial={focus}
            mini
          />
          {notes && (
            <div className="quick-tips">
              <h3>Guía · {focus.hero.name}</h3>
              <p>{notes.plan}</p>
              <p>{notes.warning}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export function SecondScreen(props: Props) {
  const [win, attach] = useState<Window | null>(null);
  const [blocked, warn] = useState(false);
  useEffect(() => {
    if (!win) return;
    const clear = () => attach(null);
    const close = () => win.close();
    win.addEventListener("pagehide", clear);
    window.addEventListener("pagehide", close);
    return () => {
      win.removeEventListener("pagehide", clear);
      window.removeEventListener("pagehide", close);
      close();
    };
  }, [win]);
  function open() {
    if (win && !win.closed) {
      win.focus();
      return;
    }
    const popup = window.open("", "_blank", "popup,width=1140,height=740");
    warn(!popup);
    if (!popup) return;
    const doc = popup.document;
    doc.documentElement.lang = "es";
    doc.title = "OW Hero Picker · Segunda pantalla";
    document
      .querySelectorAll("link[rel=stylesheet],style")
      .forEach((node) => doc.head.append(node.cloneNode(true)));
    attach(popup);
  }
  return (
    <>
      <Hint text="Abrir la vista en otra ventana">
        <Button
          className="monitor-btn"
          size="sm"
          aria-label="Segunda pantalla"
          onClick={open}
        >
          <MonitorPlay />
          <span>Segunda pantalla</span>
        </Button>
      </Hint>
      {blocked && (
        <div role="alert" className="popup-error">
          Permite ventanas emergentes para abrir la segunda pantalla.
          <button aria-label="Cerrar aviso" onClick={() => warn(false)}>
            <X />
          </button>
        </div>
      )}
      {win &&
        !win.closed &&
        createPortal(<Board {...props} win={win} />, win.document.body)}
    </>
  );
}
