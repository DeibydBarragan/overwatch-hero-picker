import { useState } from "react";
import {
  ArrowLeftRight,
  ChevronRight,
  Copy,
  Check,
  Crown,
  Map,
  Users,
  Swords,
  Star,
  Trophy,
  Signal,
  Info,
  ChevronDown,
} from "lucide-react";
import { grade, compare } from "../engine/recommendation";
import { roleNames, statistics, styleNames } from "../data";
import type { Preferences, Result } from "../types";
import { Avatar, Hint, Modal, RoleIcon } from "./common";
import { Button } from "./ui/button";
import { copy } from "./Guide";
import { Decision, Difference, MatrixButton } from "./LiveAnalysis";
import { signed } from "../engine/switch";
import { poolLimit } from "../store/state";
export const tone = (n: number) =>
  n >= 85
    ? "#51e2ac"
    : n >= 70
      ? "#85ddad"
      : n >= 55
        ? "#ffcd63"
        : n >= 40
          ? "#ff9c51"
          : "#ff7a83";
function Metrics({ r }: { r: Result }) {
  return (
    <div className="metrics">
      {[Swords, Map, Users, Star].map((Icon, i) => {
        const value = [r.counter, r.map, r.synergy, r.mastery][i];
        return (
          <div key={i}>
            <span>
              <Icon />
              {["Counters", "Mapa", "Sinergia", "Dominio"][i]}
              <b>{value ?? "—"}</b>
            </span>
            <div className="track">
              <div style={{ width: (value ?? 0) + "%" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
function Rating({ score }: { score: number }) {
  return (
    <span className="rating" style={{ color: tone(score) }}>
      {score}
      <small>/100</small>
    </span>
  );
}
function Confidence({ r }: { r: Result }) {
  return (
    <Hint text="Según la información disponible y la antigüedad de los datos">
      <span tabIndex={0} className="confidence">
        <Signal size={16} />
        Confianza {r.confidence.toLowerCase()}
      </span>
    </Hint>
  );
}
function Report({ r, p, map }: { r: Result; p: Preferences; map: string }) {
  return (
    <div className="report">
      <div className="flex justify-between items-center gap-2">
        <b style={{ color: tone(r.score) }}>{grade(r.score)}</b>
        <Confidence r={r} />
      </div>
      <p>{r.explanation}</p>
      {r.context.map((x) => (
        <p key={x.reason}>
          {signed(x.points)} en Counters · {x.reason}
        </p>
      ))}
      <p>
        <b className="text-emerald-300">Ventaja</b> · {r.pros}
      </p>
      <p>
        <b className="text-rose-300">Riesgo</b> · {r.cons}
      </p>
      {r.stat && (
        <a
          target="_blank"
          rel="noreferrer"
          href={statistics[p.format].maps[map].source}
        >
          Blizzard · {r.stat.win} % de victorias en este mapa (PC, América,
          todos los rangos, sin tamaño de muestra)
        </a>
      )}
    </div>
  );
}
function Compare({ rows, close }: { rows: Result[]; close: () => void }) {
  const [l, left] = useState(0),
    [r, right] = useState(1);
  const a = rows[l],
    b = rows[r];
  return (
    <Modal title="Comparar héroes" close={close}>
      <div className="compare">
        {[l, r].map((k, i) => (
          <div key={i}>
            <Avatar id={rows[k].hero.id} />
            <select
              aria-label={"Héroe " + (i + 1)}
              value={k}
              onChange={(e) => (i ? right : left)(+e.target.value)}
            >
              {rows.map((v, n) => (
                <option key={n} value={n} disabled={n === (i ? l : r)}>
                  {v.hero.name}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      {compare(a, b).map((o) => (
        <div key={o.label} className="comparison">
          <b className={(o.diff ?? 0) > 0 ? "text-emerald-300" : ""}>
            {o.x ?? "—"}
          </b>
          {o.label}
          <b className={(o.diff ?? 0) < 0 ? "text-emerald-300" : ""}>
            {o.y ?? "—"}
          </b>
        </div>
      ))}
      <div className="compare">
        {[a, b].map((x) => (
          <div key={x.hero.id}>
            <b>{x.hero.style}</b>
            <p>{x.pros}</p>
            <p className="text-rose-200">{x.cons}</p>
          </div>
        ))}
      </div>
    </Modal>
  );
}
type Props = {
  current?: Result;
  charge: number;
  ranking: Result[];
  alternatives: Result[];
  active?: Result;
  select: (id: string) => void;
  manage: () => void;
  p: Preferences;
  map: string;
};
export function Ranking({
  current,
  charge,
  ranking,
  alternatives,
  active,
  select,
  manage,
  p,
  map,
}: Props) {
  const [compareOpen, show] = useState(false),
    [copied, set] = useState(false);
  const top = ranking[0];
  return (
    <section className="ranking">
      <div className="heading">
        <h2>
          <Trophy />
          Recomendaciones
        </h2>
        <div className="flex gap-1">
          <MatrixButton {...{ ranking, current, active }} />
          <Button
            size="sm"
            disabled={ranking.length < 2}
            onClick={() => show(true)}
            aria-label="Comparar"
          >
            <ArrowLeftRight size={16} />
            <span className="compare-label">Comparar</span>
          </Button>
          <Hint text="Copiar ranking">
            <Button
              size="sm"
              aria-label="Copiar ranking"
              disabled={!top}
              onClick={async () => {
                await copy(
                  ranking
                    .map(
                      (x, i) =>
                        i +
                        1 +
                        ". " +
                        x.hero.name +
                        " · " +
                        x.score +
                        "/100 · " +
                        grade(x.score),
                    )
                    .join("\n"),
                );
                set(true);
                setTimeout(() => set(false), 1700);
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </Button>
          </Hint>
        </div>
      </div>
      {current && <Decision current={current} top={top} charge={charge} />}
      {!top ? (
        <div className="panel empty">
          <Star />
          <h2>
            {p.pool[p.role].length
              ? "Sin favoritos disponibles"
              : "Elige tus favoritos"}
          </h2>
          <p>
            {p.pool[p.role].length
              ? "Revisa los bloqueos y las elecciones aliadas."
              : "Añade hasta " +
                poolLimit +
                " héroes de " +
                roleNames[p.role] +
                " para recibir recomendaciones."}
          </p>
          <Button variant="default" onClick={manage}>
            Mis favoritos
          </Button>
        </div>
      ) : (
        <>
          <article
            className={"winner panel " + (active === top ? "selected" : "")}
          >
            <button
              className="featured"
              onClick={() => select(top.hero.id)}
              aria-pressed={active === top}
            >
              <img
                key={top.hero.id}
                src={"/art/" + top.hero.id + ".jpg"}
                alt=""
              />
              <span className="ribbon">
                <Crown size={16} fill="currentColor" />
                Mejor elección
              </span>
              <span
                className={
                  "display-name " + (top.hero.name.length > 9 ? "long" : "")
                }
              >
                {top.hero.name}
              </span>
              <span className="playstyle">
                <RoleIcon role={p.role} />
                {roleNames[p.role]} <i /> {top.hero.style}
              </span>
              <span className="top-score">
                <Rating score={top.score} />
                <Difference row={top} current={current} />
                <span style={{ color: tone(top.score) }}>
                  {grade(top.score)}
                </span>
              </span>
            </button>
            <Metrics r={top} />
            <details key={top.hero.id}>
              <summary>
                <Confidence r={top} />
                <span>
                  Ver análisis <ChevronDown size={15} />
                </span>
              </summary>
              <Report r={top} p={p} map={map} />
            </details>
          </article>
          <div className="rank-heading">
            <h3>Ranking de favoritos</h3>
            <button onClick={manage}>
              <Star size={14} />
              Editar
            </button>
          </div>
          {ranking.slice(1).map((r, i) => (
            <article
              className={"runner panel " + (active === r ? "selected" : "")}
              key={r.hero.id}
            >
              <button
                aria-expanded={active === r}
                aria-pressed={active === r}
                onClick={() => select(active === r ? top.hero.id : r.hero.id)}
              >
                <em>#{i + 2}</em>
                <div className="runner-img">
                  <Avatar id={r.hero.id} />
                </div>
                <div className="runner-name">
                  <h3>{r.hero.name}</h3>
                  <span>
                    {r.hero.style} <i /> {styleNames[r.hero.style]}
                  </span>
                </div>
                <div className="row-score">
                  <Rating score={r.score} />
                  <Difference row={r} current={current} />
                </div>
                <ChevronRight size={18} />
              </button>
              {active === r && (
                <div className="runner-extra">
                  <Metrics r={r} />
                  <Report r={r} p={p} map={map} />
                </div>
              )}
            </article>
          ))}
          {!!alternatives.length && (
            <details className="extras panel">
              <summary>
                Alternativas fuera de mi pool
                <ChevronDown />
              </summary>
              {alternatives.map((x) => (
                <p key={x.hero.id}>
                  {x.hero.name} · {x.score}/100 · {x.pros}
                </p>
              ))}
            </details>
          )}
          <p className="footnote">
            <Info size={15} />
            {top.counter === null && top.synergy === null
              ? map
                ? "Solo se conoce el mapa. Añade héroes para afinar el ranking."
                : "Sin datos de partida. La confianza es baja."
              : "La compatibilidad táctica no indica la probabilidad de victoria."}
          </p>
          {compareOpen && <Compare rows={ranking} close={() => show(false)} />}
        </>
      )}
    </section>
  );
}
