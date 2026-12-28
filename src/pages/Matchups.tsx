import { useState } from "react";
import { ArrowLeftRight, ChevronDown, ExternalLink } from "lucide-react";
import { Gallery, Avatar, Modal, RoleIcon } from "../components/common";
import { abilities, byId, heroes, maps, roleNames, rangeNames } from "../data";
import { opponents, partners } from "../engine/pairs";
import { weakness } from "../engine/recommendation";
import { roles, type Role, type Pair } from "../types";
export function Matchups() {
  const [id, pick] = useState(heroes[0].id),
    [role, filter] = useState<Role | "">(""),
    [open, show] = useState(false);
  const h = byId[id],
    kit = abilities[id];
  const candidates = heroes.filter(
    (x) => x !== h && (!role || role === x.role),
  );
  const sorted = (list: Pair[]) => list.sort((a, b) => b.score - a.score);
  const groups = [
    {
      title: "Mejores counters",
      rows: sorted(
        candidates.map((x) => ({ ...opponents[x.id][id], hero: x })),
      ),
    },
    {
      title: "Eficaz contra",
      rows: sorted(candidates.map((x) => opponents[id][x.id])),
    },
    {
      title: "Mayor sinergia",
      rows: sorted(candidates.map((x) => partners[id][x.id])),
    },
  ];
  function counter(r: Role) {
    return heroes
      .filter((x) => x.role === r && x !== h)
      .sort((a, b) => opponents[b.id][id].score - opponents[a.id][id].score)[0];
  }
  return (
    <div className="secondary matchups">
      <section className="panel form">
        <h2>
          <ArrowLeftRight />
          Counters y sinergias
        </h2>
        <button className="guide-hero" onClick={() => show(true)}>
          <Avatar id={id} />
          <h3>{h.name}</h3>
          <span>{roleNames[h.role]}</span>
          <ChevronDown />
        </button>
        <h3>
          {h.style} · Distancia {rangeNames[h.range]}
        </h3>
        <p>{h.plan}</p>
        <p>{weakness(h)}</p>
        <h4>Habilidades</h4>
        <p>{kit.abilities.join(" · ")}</p>
        <a href={h.source} target="_blank" rel="noreferrer">
          Ficha de Blizzard <ExternalLink size={14} />
        </a>
        <h4>Mapas favorables</h4>
        <p>
          {maps
            .filter((a) => a.styles[h.style] === 5 && a.mode !== "Clash")
            .map((a) => a.name + " (" + a.mode + ")")
            .join(" · ")}
        </p>
        <h4>Cómo enfrentarlo</h4>
        {roles.map((r) => {
          const x = counter(r);
          return (
            <p key={r}>
              <strong>
                {roleNames[r]} · {x.name}.
              </strong>{" "}
              {opponents[x.id][id].reason}. {x.plan}
            </p>
          );
        })}
      </section>
      <section className="panel">
        <div className="segments">
          <button aria-pressed={!role} onClick={() => filter("")}>
            Todos
          </button>
          {roles.map((r) => (
            <button key={r} aria-pressed={role === r} onClick={() => filter(r)}>
              <RoleIcon role={r} />
              {roleNames[r]}
            </button>
          ))}
        </div>
        {groups.map(({ title, rows }) => (
          <div key={title} className="pair-group">
            <h3>{title}</h3>
            {rows.slice(0, 4).map((pair) => {
              const x = pair.hero;
              return (
                <button key={x.id} onClick={() => pick(x.id)}>
                  <Avatar id={x.id} />
                  <span>
                    <strong>{x.name}</strong>
                    {pair.reason}.
                    <small>
                      Vigila {abilities[x.id].reserve} de {x.name}
                    </small>
                  </span>
                  <b>{pair.score}</b>
                </button>
              );
            })}
          </div>
        ))}
      </section>
      {open && (
        <Modal title="Consultar héroe" close={() => show(false)}>
          <Gallery
            onPick={(x) => {
              pick(x.id);
              show(false);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
