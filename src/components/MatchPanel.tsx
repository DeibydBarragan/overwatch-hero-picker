import { MasteryControls } from "./MasteryControls";
import { ScreenImport } from "./ScreenImport";
import { useState, type ComponentProps } from "react";
import {
  Ban,
  ChevronDown,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Swords,
  Shield,
  MapPin,
  Users,
  UserRoundX,
  X,
} from "lucide-react";
import { arena, byId, directional, maps, roleNames, sections } from "../data";
import type { Match, Preferences, Team, Role } from "../types";
import { empty, positions } from "../store/state";
import {
  Avatar,
  Gallery,
  Hint,
  Modal,
  normalize,
  RoleIcon,
  Roles,
  SearchBox,
} from "./common";
import { Button } from "./ui/button";
type Slot = { team: Team; key: string; role: Role };
type Props = {
  p: Preferences;
  m: Match;
  edit: (v: Partial<Match>) => void;
  update: (v: Partial<Preferences>) => void;
  scan: ComponentProps<typeof ScreenImport>["scan"];
};
function MapPicker({ edit }: { edit: Props["edit"] }) {
  const [query, search] = useState(""),
    [mode, filter] = useState("");
  const list = maps.filter(
    (a) =>
      (!mode || mode === a.mode) &&
      normalize(a.name).includes(normalize(query)),
  );
  return (
    <>
      <div className="flex gap-2">
        <SearchBox value={query} set={search} placeholder="Buscar mapa" />
        <select
          value={mode}
          aria-label="Modalidad"
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Todos los modos</option>
          {[...new Set(maps.map((a) => a.mode))].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <Button
        className="my-4 w-full"
        onClick={() => edit({ map: "", section: "" })}
      >
        Mapa desconocido
      </Button>
      <div className="map-grid">
        {list.map((a) => (
          <button
            className="map"
            key={a.id}
            onClick={() => edit({ map: a.id, section: "" })}
          >
            <img alt="" src={"/maps/" + a.id + ".jpg"} loading="lazy" />
            <strong>{a.name}</strong>
            <small>
              {a.mode}
              {a.mode === "Clash" ? " · Fuera de rotación" : ""}
            </small>
          </button>
        ))}
      </div>
      {!list.length && "Sin resultados"}
    </>
  );
}
export function MatchPanel({ p, m, edit, update, scan }: Props) {
  const [modal, open] = useState<
    "map" | "banned" | "unavailable" | "current" | Slot | null
  >(null);
  const a = arena(m.map),
    close = () => open(null);
  function teamRow(team: Team) {
    const ally = team === "allies";
    const list = positions(p.role, p.format, team);
    const label = ally ? "Equipo aliado" : "Equipo enemigo";
    const count = Object.keys(m[team]).length;
    const reset = "Reiniciar " + label.toLowerCase();
    return (
      <div className={ally ? "ally" : "enemy"}>
        <div className="field-label">
          <Users size={16} />
          {label}
          <small>
            {count}/{list.length}
          </small>
          <button
            className="team-reset"
            aria-label={reset}
            title={reset}
            disabled={!count}
            onClick={() => edit({ [team]: {} })}
          >
            <RotateCcw /> Reiniciar
          </button>
        </div>
        <div className="slots">
          {list.map((s) => {
            const id = m[team][s.key],
              title =
                label +
                " · " +
                roleNames[s.role] +
                " " +
                (Number(s.key.slice(-1)) + 1) +
                (id ? " · " + byId[id].name : "");
            return (
              <div className="team-slot" key={s.key}>
                <Hint text={title}>
                  <button
                    aria-label={title}
                    onClick={() => open({ ...s, team })}
                  >
                    {id ? (
                      <Avatar id={id} />
                    ) : (
                      <>
                        <RoleIcon role={s.role} />
                        <Plus size={12} />
                      </>
                    )}
                  </button>
                </Hint>
                {id && (
                  <button
                    className="clear-slot"
                    aria-label={
                      "Quitar a " +
                      byId[id].name +
                      " del " +
                      label.toLowerCase()
                    }
                    onClick={(e) => {
                      e.currentTarget.parentElement
                        ?.querySelector("button")
                        ?.focus({ preventScroll: true });
                      edit({ [team]: { ...m[team], [s.key]: "" } });
                    }}
                  >
                    <X strokeWidth={3} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }
  function locks(field: "banned" | "unavailable") {
    return (
      <div className="flex flex-wrap gap-2">
        {m[field].map((id) => (
          <button
            className="locked"
            key={id}
            aria-label={"Quitar " + byId[id].name}
            onClick={() => edit({ [field]: m[field].filter((x) => x !== id) })}
          >
            <Avatar id={id} />
            <X size={12} />
          </button>
        ))}
      </div>
    );
  }
  return (
    <aside className="panel match">
      <div className="heading">
        <h2>
          <SlidersHorizontal />
          Partida
        </h2>
        <Hint text="Reiniciar composición y bloqueos">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Reiniciar composición"
            onClick={() =>
              edit({
                allies: empty.allies,
                enemies: {},
                banned: [],
                unavailable: [],
                current: "",
                charge: 0,
              })
            }
          >
            <RotateCcw size={17} />
          </Button>
        </Hint>
      </div>
      <div className="match-content">
        <div className="match-col">
          <ScreenImport scan={scan} />
          <div>
            <div className="field-label">Tu rol</div>
            <Roles role={p.role} set={(role) => update({ role })} />
          </div>
          <div>
            <div className="field-label">Formato</div>
            <div className="segments formats">
              {([5, 6] as const).map((f) => (
                <button
                  key={f}
                  aria-pressed={p.format === f}
                  onClick={() => update({ format: f })}
                >
                  {f}v{f}
                </button>
              ))}
            </div>
          </div>
          <div className="current-player col-span-full">
            <div className="field-label">Estoy jugando con</div>
            <button
              className="player-select"
              aria-label="Seleccionar héroe actual"
              onClick={() => open("current")}
            >
              {m.current ? (
                <>
                  <Avatar id={m.current} />
                  {byId[m.current].name}
                </>
              ) : (
                <>
                  <RoleIcon role={p.role} />
                  Elegir héroe
                </>
              )}
              <ChevronDown />
            </button>
            {m.current && (
              <label>
                Definitiva
                <input
                  type="range"
                  aria-label="Carga de definitiva"
                  value={m.charge}
                  onChange={(e) => edit({ charge: +e.target.value })}
                />
                <b>{m.charge}%</b>
              </label>
            )}
          </div>
          <MasteryControls p={p} update={update} />
        </div>
        <div className="match-col">
          <div className="map-group">
            <div className="field-label">
              Mapa
              {a && (
                <select
                  className="phase"
                  value={m.section}
                  aria-label="Sección del mapa"
                  onChange={(e) => edit({ section: e.target.value })}
                >
                  <option value="">Todo el mapa</option>
                  {sections(a).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
            </div>
            <button className="map" onClick={() => open("map")}>
              {a ? (
                <>
                  <img src={"/maps/" + a.id + ".jpg"} alt="" />
                  <strong>{a.name}</strong>
                  <small>
                    {a.mode}
                    {a.mode === "Clash" ? " · Fuera de rotación" : ""}
                  </small>
                </>
              ) : (
                <>
                  <MapPin />
                  Mapa desconocido
                </>
              )}
              <ChevronDown />
            </button>
            {directional(a) && (
              <div className="segments sides mt-2">
                {["Ataque", "Defensa"].map((side, i) => (
                  <button
                    key={side}
                    aria-pressed={side === m.side}
                    onClick={() => edit({ side })}
                  >
                    {i ? <Shield /> : <Swords />}
                    {side}
                  </button>
                ))}
              </div>
            )}
          </div>
          {teamRow("allies")}
          {teamRow("enemies")}
          <Button
            className="col-span-full"
            disabled={
              !Object.keys(m.allies).length && !Object.keys(m.enemies).length
            }
            onClick={() => edit({ allies: {}, enemies: {} })}
          >
            <RotateCcw />
            Reiniciar equipos
          </Button>
          <div className="locks">
            <button onClick={() => open("banned")}>
              <Ban />
              Héroes baneados
              <Plus />
            </button>
            {locks("banned")}
            <button onClick={() => open("unavailable")}>
              <UserRoundX />
              No disponibles
              <Plus />
            </button>
            {locks("unavailable")}
          </div>
        </div>
      </div>
      {modal === "current" && (
        <Modal title="Estoy jugando con" close={close}>
          <Button
            className="mb-4 w-full"
            onClick={() => {
              edit({ current: "", charge: 0 });
              close();
            }}
          >
            Sin héroe actual
          </Button>
          <Gallery
            role={p.role}
            disabled={[
              ...m.banned,
              ...m.unavailable,
              ...Object.values(m.allies),
            ]}
            selected={[m.current]}
            onPick={(h) => {
              edit({
                current: h.id,
                charge: h.id === m.current ? m.charge : 0,
              });
              close();
            }}
          />
        </Modal>
      )}
      {modal === "map" && (
        <Modal title="Seleccionar mapa" close={close}>
          <MapPicker
            edit={(v) => {
              edit(v);
              close();
            }}
          />
        </Modal>
      )}
      {modal && typeof modal === "object" && (
        <Modal
          title={
            (modal.team === "allies" ? "Aliado" : "Enemigo") +
            " · " +
            roleNames[modal.role]
          }
          close={close}
        >
          <Button
            className="mb-4 w-full"
            onClick={() => {
              edit({ [modal.team]: { ...m[modal.team], [modal.key]: "" } });
              close();
            }}
          >
            Dejar como desconocido
          </Button>
          <Gallery
            role={modal.role}
            disabled={[
              ...m.banned,
              ...Object.values(m[modal.team]),
              ...(modal.team === "allies" ? [m.current] : []),
            ]}
            selected={[m[modal.team][modal.key]]}
            onPick={(h) => {
              edit({ [modal.team]: { ...m[modal.team], [modal.key]: h.id } });
              close();
            }}
          />
        </Modal>
      )}
      {(modal === "banned" || modal === "unavailable") && (
        <Modal
          title={
            modal === "banned" ? "Héroes baneados" : "No disponibles para mí"
          }
          close={close}
        >
          <div className="flex justify-between mb-4 items-center">
            <span>{m[modal].length} seleccionados</span>
            <Button variant="default" onClick={close}>
              Listo
            </Button>
          </div>
          <Gallery
            selected={m[modal]}
            onPick={(h) =>
              edit({
                [modal]: m[modal].includes(h.id)
                  ? m[modal].filter((x) => x !== h.id)
                  : [...m[modal], h.id],
              })
            }
          />
        </Modal>
      )}
    </aside>
  );
}
