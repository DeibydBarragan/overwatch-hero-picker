import { useState } from "react";
import { ChevronUp, ChevronDown, Star, X, GripVertical } from "lucide-react";
import { Avatar, Gallery, Roles } from "../components/common";
import { Button } from "../components/ui/button";
import { byId, roleNames } from "../data";
import type { Preferences } from "../types";
import { poolLimit, setPool } from "../store/state";
export type SettingsProps = {
  p: Preferences;
  update: (p: Partial<Preferences>) => void;
};
export function Favorites({ p, update }: SettingsProps) {
  const [message, say] = useState("");
  const r = p.role,
    list = p.pool[r];
  function save(ids: string[]) {
    say("");
    update(setPool(p, r, ids));
  }
  function move(i: number, j: number) {
    if (i === j || i < 0 || j < 0 || j >= list.length || i >= list.length)
      return;
    const next = [...list];
    next.splice(j, 0, ...next.splice(i, 1));
    save(next);
  }
  return (
    <div className="secondary">
      <section className="panel">
        <h2>
          <Star />
          Mis favoritos · {list.length}/{poolLimit}
        </h2>
        <Roles
          role={r}
          set={(role) => {
            say("");
            update({ role });
          }}
        />
        <p>
          Arrastra los seis puntos para ordenar. La estrella indica tu héroe principal y
          resuelve empates.
        </p>
        {list.map((id, i) => {
          const h = byId[id],
            main = p.main[r] === id;
          return (
            <div
              className="favorite"
              key={id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                move(list.indexOf(e.dataTransfer.getData("application/x-ow-favorite")), i);
              }}
            >
              <div className="flex items-center">
                <span
                  className="favorite-grip"
                  title={"Arrastrar para reordenar a " + h.name}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("application/x-ow-favorite", id);
                  }}
                >
                  <GripVertical size={18} />
                </span>
                <Avatar id={id} />
                <strong className="mr-auto">{h.name}</strong>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={"Principal " + h.name}
                  aria-pressed={main}
                  onClick={() => update({ main: { ...p.main, [r]: id } })}
                >
                  <Star
                    fill={main ? "var(--orange)" : "none"}
                    color={main ? "var(--orange)" : undefined}
                  />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={!i}
                  aria-label={"Subir " + h.name}
                  onClick={() => move(i, i - 1)}
                >
                  <ChevronUp />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={i === list.length - 1}
                  aria-label={"Bajar " + h.name}
                  onClick={() => move(i, i + 1)}
                >
                  <ChevronDown />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={"Quitar " + h.name}
                  onClick={() => save(list.filter((x) => x !== id))}
                >
                  <X />
                </Button>
              </div>
              <label>
                Dominio
                <input
                  type="range"
                  aria-label={"Dominio de " + h.name}
                  value={p.mastery[id] ?? 50}
                  onChange={(e) =>
                    update({ mastery: { ...p.mastery, [id]: +e.target.value } })
                  }
                />
                <b>{p.mastery[id] ?? 50}</b>
              </label>
            </div>
          );
        })}
        {!list.length && (
          <p>Selecciona un héroe de {roleNames[r]} en el catálogo.</p>
        )}
      </section>
      <section className="panel">
        <h2>Catálogo de héroes</h2>
        <p>Selecciona un retrato para añadir o quitar un favorito de su rol.</p>
        <div role="status" className="text-accent">
          {message}
        </div>
        <Gallery
          selected={Object.values(p.pool).flat()}
          onPick={(h) => {
            const ids = p.pool[h.role],
              has = ids.includes(h.id);
            if (!has && ids.length >= poolLimit) {
              say(
                "Ya tienes " +
                  poolLimit +
                  " favoritos de " +
                  roleNames[h.role] +
                  ". Quita uno para añadir otro.",
              );
              update({ role: h.role });
              return;
            }
            say("");
            update({
              ...setPool(
                p,
                h.role,
                has ? ids.filter((x) => x !== h.id) : [...ids, h.id],
              ),
              role: h.role,
            });
          }}
        />
      </section>
    </div>
  );
}
