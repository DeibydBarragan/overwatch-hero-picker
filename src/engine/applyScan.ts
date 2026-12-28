import { arena, byId, roleNames } from "../data";
import { positions, reconcile } from "../store/state";
import type { Scan } from "./recognize.ts";
import { matchMap } from "./mapText";
import type { Match, Preferences, Role, Team } from "../types";

function fill(ids: string[], slots: { role: Role; key: string }[]) {
  const left = [...ids];
  const map: Record<string, string> = {};
  for (const s of slots) {
    const i = left.findIndex((id) => byId[id]?.role === s.role);
    if (i >= 0) map[s.key] = left.splice(i, 1)[0];
  }
  return { map, left };
}

/**
 * Pasa lo que reconoció la captura a las preferencias y a la partida.
 * Aliados y héroe propio se reemplazan. Los enemigos solo se reemplazan si
 * la captura muestra el equipo enemigo.
 */
export function applyScan(
  scan: Scan,
  p: Preferences,
  m: Match,
): { p: Preferences; m: Match; message: string } {
  if (scan.layout === "ninguno" || !scan.allies.length)
    return {
      p,
      m,
      message:
        "No encontré retratos. Usa la tabla de puntuación (Tab) o la selección de héroe.",
    };
  const roleOfMine = (i: number) => byId[scan.allies[i]?.id]?.role;
  let mine = scan.mine;
  if (mine < 0)
    mine = scan.allies.findIndex((s) => byId[s.id]?.role === p.role);
  if (mine < 0) mine = 0;
  const myId = scan.allies[mine].id;
  const size = scan.allies.length;
  const next: Preferences = {
    ...p,
    role: roleOfMine(mine) ?? p.role,
    format: size === 6 ? 6 : size === 5 ? 5 : p.format,
  };
  const mates = scan.allies
    .filter((_, i) => i !== mine)
    .map((s) => s.id)
    .filter(Boolean);
  const allies = fill(mates, positions(next.role, next.format, "allies"));
  const enemyBlock = scan.enemies.length > 0;
  const foes = fill(
    scan.enemies.map((s) => s.id).filter(Boolean),
    positions(next.role, next.format, "enemies"),
  );
  const keep = myId && myId === m.current && next.role === p.role;
  const reconciled = reconcile(
    {
      ...m,
      current: myId,
      charge: keep ? m.charge : 0,
      allies: allies.map,
      enemies: enemyBlock ? foes.map : m.enemies,
    },
    next,
  );
  const mapId = matchMap(scan.mapText);
  const match: Match = {
    ...reconciled,
    map: mapId || reconciled.map,
    section: mapId && mapId !== m.map ? "" : reconciled.section,
    side: scan.side || reconciled.side,
  };
  const parts: string[] = [];
  parts.push(
    myId
      ? "Tú: " + byId[myId].name + " (" + roleNames[next.role] + ")"
      : "No reconocí tu héroe",
  );
  const slots = (team: Team) => positions(next.role, next.format, team).length;
  parts.push(
    "Aliados " + Object.keys(match.allies).length + "/" + slots("allies"),
  );
  if (enemyBlock)
    parts.push(
      "Enemigos " + Object.keys(match.enemies).length + "/" + slots("enemies"),
    );
  if (mapId)
    parts.push(
      "Mapa: " +
        (arena(mapId)?.name ?? mapId) +
        (scan.side ? " (" + scan.side + ")" : ""),
    );
  else if (scan.side)
    parts.push(
      "Lado: " +
        scan.side +
        (scan.mapText ? ". Mapa no reconocido: «" + scan.mapText + "»" : ""),
    );
  const extra = [...allies.left, ...foes.left].map((id) => byId[id].name);
  if (extra.length) parts.push("Sin cupo: " + extra.join(", "));
  return {
    p: next,
    m: match,
    message: parts.join(" · ") + ". Corrige lo que falte en el panel.",
  };
}
