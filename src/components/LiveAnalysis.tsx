import { useState } from "react";
import { ArrowLeftRight, Grid3X3, ShieldCheck, Swords } from "lucide-react";
import { abilities, rangeNames } from "../data";
import { formation, impact, teamAdvice } from "../engine/composition";
import { signed, switchAdvice } from "../engine/switch";
import type { Result, Pair } from "../types";
import { Avatar, Hint, Modal } from "./common";
import { Button } from "./ui/button";

export function Decision({
  current,
  top,
  charge,
}: {
  current: Result;
  top?: Result;
  charge: number;
}) {
  const advice = switchAdvice(current, top, charge);
  return (
    <div className="decision" role="status">
      <Avatar id={current.hero.id} />
      <div>
        <small>
          {current.hero.name} · {current.score}/100 · Definitiva {charge}%
        </small>
        <strong>{advice.title}</strong>
        <p>{advice.detail}</p>
      </div>
      {advice.gap >= advice.threshold ? <ArrowLeftRight /> : <ShieldCheck />}
    </div>
  );
}
export function Difference({
  row,
  current,
}: {
  row: Result;
  current?: Result;
}) {
  if (!current) return null;
  const delta = row.score - current.score;
  return (
    <span
      className="diff"
      data-state={delta > 0 ? "up" : delta < 0 ? "down" : "even"}
    >
      {current.hero.id === row.hero.id ? "Actual" : signed(delta) + " pts"}
    </span>
  );
}

export function matrixRows(ranking: Result[], current?: Result) {
  return current && !ranking.includes(current)
    ? [...ranking, current]
    : ranking;
}
const state = (p: Pair) =>
  p.score >= 65 ? "A favor" : p.score < 40 ? "En contra" : "Parejo";
export function DuelGrid({
  rows,
  current,
  initial,
  mini = false,
}: {
  rows: Result[];
  current?: Result;
  initial?: Result;
  mini?: boolean;
}) {
  const [selection, set] = useState({
    id: initial?.hero.id,
    foe: initial?.opponents[0]?.hero.id,
  });
  const selected = rows.find((r) => r.hero.id === selection.id) ?? rows[0];
  const foe =
    selected?.opponents.find((x) => x.hero.id === selection.foe) ??
    selected?.opponents[0];
  if (!selected || !foe)
    return (
      <p className="matrix-empty">
        {!selected
          ? "Selecciona tu héroe o añade favoritos para comparar."
          : "Añade rivales en Equipo enemigo para ver los enfrentamientos."}
      </p>
    );
  const delta = impact(selected, foe.hero.id);
  const friend = selected.hero;
  const issue = teamAdvice(selected);
  const rivals = [...rows[0].opponents].sort(
    (a, b) => (a.slot ?? 0) - (b.slot ?? 0),
  );
  return (
    <div className="duels">
      <div className="formations">
        <span>Aliados · {formation(selected.partners)}</span>
        <span>Rivales · {formation(rivals)}</span>
      </div>
      <div className="matrix-scroll">
        <table aria-label="Enfrentamientos individuales">
          <thead>
            <tr>
              <th scope="col">Tu héroe</th>
              {rivals.map(({ hero }) => (
                <th scope="col" key={hero.id}>
                  <Avatar id={hero.id} />
                  <span>{hero.name}</span>
                </th>
              ))}
              <th scope="col">Counters</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.hero.id}>
                <th scope="row">
                  <div>
                    <Avatar id={row.hero.id} />
                    <span>
                      {row.hero.name}
                      {current === row && <small>Actual</small>}
                    </span>
                  </div>
                </th>
                {rivals.map(({ hero }) => {
                  const pair = row.opponents.find(
                    (x) => x.hero.id === hero.id,
                  )!;
                  return (
                    <td key={hero.id}>
                      <button
                        data-state={state(pair)}
                        aria-label={
                          row.hero.name +
                          " contra " +
                          hero.name +
                          " · " +
                          pair.score +
                          " · " +
                          state(pair)
                        }
                        aria-pressed={selected === row && foe === pair}
                        onClick={() => set({ id: row.hero.id, foe: hero.id })}
                      >
                        {pair.score}
                      </button>
                    </td>
                  );
                })}
                <td>
                  <b>{row.counter}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="legend">
        <span>0–39 En contra</span>
        <span>40–64 Parejo</span>
        <span>65–100 A favor</span>
      </div>
      <section className="duel-detail" aria-live="polite">
        <h4>
          <Swords />
          {friend.name} vs. {foe.hero.name} · {foe.score}/100
        </h4>
        <p>{foe.reason}.</p>
        {!mini && (
          <>
            <small>
              {foe.specific
                ? "Interacción específica"
                : "Estimación por rasgos"}{" "}
              · {state(foe)}
            </small>
            <p>
              {delta === null
                ? "Es el único enemigo conocido. Su puntuación determina el factor Counters."
                : "Con " +
                  foe.hero.name +
                  ", Counters varía " +
                  signed(delta) +
                  " pts frente al mismo equipo sin este rival."}
            </p>
            <p>
              Juega a distancia {rangeNames[friend.range]}. Reserva{" "}
              {abilities[friend.id].reserve} y vigila{" "}
              {abilities[foe.hero.id].reserve} de {foe.hero.name}.
            </p>
            {selected.context.map((x) => (
              <p key={x.reason}>
                {signed(x.points)} en grupo · {x.reason}
              </p>
            ))}
            {issue && <p>{issue}</p>}
          </>
        )}
      </section>
    </div>
  );
}

export function MatrixButton({
  ranking,
  current,
  active,
}: {
  ranking: Result[];
  current?: Result;
  active?: Result;
}) {
  const [opened, show] = useState(false);
  return (
    <>
      <Hint text="Matriz de enfrentamientos">
        <Button
          size="sm"
          aria-label="Matriz de enfrentamientos"
          onClick={() => show(true)}
        >
          <Grid3X3 />
          <span className="matrix-label">Matriz</span>
        </Button>
      </Hint>
      {opened && (
        <Modal title="Matriz de enfrentamientos" close={() => show(false)}>
          <DuelGrid
            rows={matrixRows(ranking, current)}
            current={current}
            initial={active}
          />
        </Modal>
      )}
    </>
  );
}
