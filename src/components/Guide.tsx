import { useState } from "react";
import {
  BookOpen,
  Clipboard,
  MapPin,
  Crosshair,
  Users,
  AlertTriangle,
  ScanEye,
  ChevronDown,
  Check,
} from "lucide-react";
import type { Result, Match, Preferences } from "../types";
import { tips } from "../engine/tips";
import { formation } from "../engine/composition";
import { Avatar, Hint } from "./common";
import { Button } from "./ui/button";
export function Guide({
  r,
  p,
  m,
  open,
  toggle,
}: {
  r?: Result;
  p: Preferences;
  m: Match;
  open: boolean;
  toggle: () => void;
}) {
  const [copied, set] = useState(false);
  const note = r ? tips(r, p, m) : null;
  const blocks = note
    ? [
        {
          title: "Estrategia",
          text: note.plan,
          Icon: Crosshair,
          color: "var(--orange)",
        },
        {
          title: "Posicionamiento",
          text: note.position,
          Icon: MapPin,
          color: "#6dbaff",
        },
        {
          title: "Objetivos prioritarios",
          text: note.focus,
          Icon: ScanEye,
          color: "#ff7e84",
        },
        {
          title: "Sinergias",
          text: note.synergy,
          Icon: Users,
          color: "#54daba",
        },
        {
          title: "Qué evitar",
          text: note.warning,
          Icon: AlertTriangle,
          color: "#ffca63",
        },
      ]
    : [];
  return (
    <aside className={"panel guide" + (open ? "" : " closed")} id="guia">
      <div className="heading">
        <h2>
          <BookOpen />
          Guía táctica
        </h2>
        <div className="guide-actions">
          <Hint text={copied ? "Copiado" : "Copiar consejos"}>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Copiar consejos"
              disabled={!r}
              onClick={async () => {
                if (!r || !note) return;
                await copy(
                  [
                    r.hero.name,
                    ...blocks.map((b) => b.text),
                    ...note.details,
                  ].join("\n"),
                );
                set(true);
                setTimeout(() => set(false), 1600);
              }}
            >
              {copied ? <Check /> : <Clipboard />}
            </Button>
          </Hint>
          <Hint text={open ? "Plegar la guía" : "Desplegar la guía"}>
            <Button
              variant="ghost"
              size="icon"
              className="guide-toggle"
              aria-label={open ? "Plegar la guía" : "Desplegar la guía"}
              aria-expanded={open}
              aria-controls="guia-cuerpo"
              onClick={toggle}
            >
              <ChevronDown />
            </Button>
          </Hint>
        </div>
      </div>
      {!open ? null : r && note ? (
        <div key={r.hero.id} id="guia-cuerpo" className="guide-body">
          <div className="guide-hero">
            <Avatar id={r.hero.id} />
            <h3>{r.hero.name}</h3>
            <span>{r.hero.style}</span>
          </div>
          {r.opponents.length >= 2 && (
            <p className="enemy-style">
              Tendencia rival · {formation(r.opponents)}
            </p>
          )}
          {blocks.map(({ title, text, color, Icon }) => (
            <section key={title}>
              <h4 style={{ color }}>
                <Icon />
                {title}
              </h4>
              <p>{text}</p>
            </section>
          ))}
          <details>
            <summary>
              Plan de combate
              <ChevronDown />
            </summary>
            {note.details.map((x) => (
              <p key={x}>{x}</p>
            ))}
          </details>
        </div>
      ) : (
        <p className="p-5">
          Elige un favorito disponible para consultar su estrategia.
        </p>
      )}
    </aside>
  );
}
export async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const t = document.createElement("textarea");
    t.value = value;
    document.body.append(t);
    t.select();
    if (!document.execCommand("copy")) window.prompt("Copia el texto", value);
    t.remove();
  }
}
