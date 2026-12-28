import { useRef, useState } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Crosshair,
  Star,
  Swords,
  Settings as Cog,
  PanelTopClose,
} from "lucide-react";
import { Toggle } from "./components/common";
import { Guide } from "./components/Guide";
import { Ranking } from "./components/Ranking";
import { MatchPanel } from "./components/MatchPanel";
import { empty, reconcile, useSettings } from "./store/state";
import { applyScan } from "./engine/applyScan";
import { scanImage } from "./engine/scanner";
import { recommend } from "./engine/recommendation";
import { Favorites } from "./pages/Favorites";
import { Matchups } from "./pages/Matchups";
import { Settings } from "./pages/Settings";
import type { Match, Preferences } from "./types";
import { sources } from "./data";
import { SecondScreen } from "./components/SecondScreen";
const nav = [
  "Hero Picker",
  "Mis favoritos",
  "Counters y sinergias",
  "Configuración",
];
export default function App() {
  const { p, set, failed } = useSettings();
  const [page, go] = useState(0),
    [m, change] = useState(empty),
    [id, pick] = useState("");
  function update(next: Partial<Preferences>) {
    const settings = { ...p, ...next };
    set(settings);
    change(reconcile(m, settings));
    pick("");
  }
  function edit(next: Partial<Match>) {
    change(reconcile({ ...m, ...next }, p));
    pick("");
  }
  const lastScan = useRef("");
  async function scan(file: Blob, auto = false) {
    const found = await scanImage(file);
    // Al vigilar la pantalla, solo cuenta una partida nueva o distinta.
    const key = JSON.stringify([
      found.layout,
      found.allies.map((s) => s.id),
      found.enemies.map((s) => s.id),
      found.side,
      found.mapText,
    ]);
    // Si reiniciaste la partida, la misma pantalla se vuelve a leer.
    const empty = !m.current && !Object.keys(m.allies).length;
    if (
      auto &&
      (found.layout === "ninguno" || (key === lastScan.current && !empty))
    )
      return "";
    lastScan.current = key;
    const result = applyScan(found, p, m);
    set(result.p);
    change(result.m);
    pick("");
    go(0);
    return result.message;
  }
  const { ranking, alternatives, current } = recommend(
    p,
    m,
    new Date().toISOString().slice(0, 10),
  );
  const active = ranking.find((r) => r.hero.id === id) ?? ranking[0];
  return (
    <Tooltip.Provider delayDuration={250}>
      <header>
        <div className="nav-shell">
          <button className="logo" onClick={() => go(0)}>
            <img src="/mark.svg" alt="" />
            <span>
              OW HERO <b>PICKER</b>
            </span>
          </button>
          <nav>
            {[Crosshair, Star, Swords, Cog].map((Icon, i) => (
              <button
                key={i}
                aria-current={page === i ? "page" : undefined}
                onClick={() => go(i)}
              >
                <Icon />
                {nav[i]}
              </button>
            ))}
          </nav>
          <div className="compact-toggle">
            <SecondScreen {...{ p, m, ranking, current, active }} />
            <PanelTopClose />
            <Toggle
              label="Modo compacto"
              on={p.compact}
              change={() => update({ compact: !p.compact })}
            />
          </div>
        </div>
      </header>
      {failed && (
        <p role="alert">
          No se pudo guardar en este navegador. Exporta las preferencias desde
          Configuración.
        </p>
      )}
      <main>
        {page === 0 ? (
          <div className={"dashboard " + (p.compact ? "compact" : "")}>
            <MatchPanel {...{ p, m, update, edit, scan }} />
            <Ranking
              {...{ ranking, alternatives, active, p, current }}
              charge={m.charge}
              map={m.map}
              select={(v) => {
                pick(v);
                if (window.innerWidth < 1050)
                  document
                    .getElementById("guia")
                    ?.scrollIntoView({ behavior: "smooth" });
              }}
              manage={() => go(1)}
            />
            <Guide {...{ p, m }} r={active} />
          </div>
        ) : page === 1 ? (
          <Favorites {...{ p, update }} />
        ) : page === 2 ? (
          <Matchups />
        ) : (
          <Settings {...{ p, update }} />
        )}
      </main>
      <footer>
        <span>OW Hero Picker · {sources.season}</span>
        <button onClick={() => go(3)}>
          Evaluación táctica · Datos del{" "}
          {sources.date.split("-").reverse().join("/")}
        </button>
      </footer>
    </Tooltip.Provider>
  );
}
