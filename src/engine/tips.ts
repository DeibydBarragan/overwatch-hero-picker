import { abilities, arena, directional, rangeNames } from "../data";
import type { Hero, Match, Preferences, Result, Pair } from "../types";
import { has, opponents } from "./pairs";
import { formation, teamAdvice } from "./composition";
import { routes, movement } from "../data/tips/terrain";
import responses from "../data/tips/ultimate.json";
const response: Record<string, string> = responses;

export function orientation(pairs: Pair[]) {
  const styles = pairs.map((p) => p.hero.style);
  return (
    styles.find(
      (s) => styles.filter((x) => x === s).length > styles.length / 2,
    ) ?? "Híbrida"
  );
}
export function priority(h: Hero) {
  if (h.role === "tank")
    return "Ocupa el espacio que tus apoyos puedan cubrir. Vuelve si entran en tu retaguardia.";
  if (h.role === "damage")
    return "Abre un segundo ángulo cuando tu tanque reciba la atención rival. Entra por el flanco solo con una salida.";
  return "Mantén visión del frente y una salida hacia tu compañero. Prioriza al aliado expuesto que aún puedas salvar.";
}
export function positioning(h: Hero, m: Match) {
  const a = arena(m.map);
  if (!a)
    return (
      "Sin mapa definido, busca cobertura a distancia " +
      rangeNames[h.range] +
      " y marca una salida antes de avanzar."
    );
  const prefix = a.name + (m.section ? " · " + m.section : "");
  const route =
    has(h, "vertical") && a.highground >= 3
      ? routes.high
      : h.range === 3
        ? routes.long
        : a.choke >= 4
          ? routes.choke
          : a.flank >= 4
            ? routes.flank
            : routes.open;
  return (
    prefix +
    " · " +
    route +
    (directional(a)
      ? m.side === "Ataque"
        ? movement.attack
        : movement.defend
      : movement.rotate)
  );
}
export function tips(r: Result, p: Preferences, m: Match) {
  const h = r.hero,
    kit = abilities[h.id];
  const { opponents: foes, partners: team } = r;
  const risks = foes.filter((x) => x.score < 40),
    easy = foes.filter((x) => x.score >= 65);
  const target = [...foes].sort(
    (a, b) =>
      b.score -
      a.score +
      18 *
        (Number(b.hero.role === "support") - Number(a.hero.role === "support")),
  )[0];
  const biggest = foes[0];
  const watch = Object.values(opponents[h.id])
    .filter((x) => !m.banned.includes(x.hero.id))
    .sort((a, b) => a.score - b.score)
    .slice(0, 2);
  const partner = team.find((x) => x.hero.role === h.role);
  const coordination = partner
    ? (h.role === "tank"
        ? "Alterna el avance y la protección de la retaguardia con "
        : h.role === "support"
          ? "Escalona las defensas y reparte la sanación con "
          : "Busca un ángulo cruzado con ") +
      partner.hero.name +
      "."
    : h.role === "tank" && p.format === 5
      ? "Como único tanque, vuelve si presionan a tus apoyos."
      : priority(h);
  const plan = h.plan;
  const targets = target
    ? "Presiona a " +
      target.hero.name +
      " si queda expuesto. Espera a que use " +
      abilities[target.hero.id].reserve +
      " antes de comprometerte."
    : "Identifica primero a los apoyos sin cobertura. Si aparecen " +
      watch.map((x) => x.hero.name).join(" o ");
  const focus = target
    ? targets
    : watch.length
      ? targets + " y frenan tu avance, reconsidera la elección."
      : "Busca un rival que haya perdido la cobertura de su equipo.";
  const synergy = team.length
    ? team[0].hero.name + " · " + team[0].reason + ". " + coordination
    : coordination;
  const warning =
    teamAdvice(r) ||
    (risks.length
      ? (risks[0].specific ? risks[0].hero.name + " · " : "") +
        risks[0].reason +
        "."
      : r.cons);
  const details = [
    priority(h),
    "Mantén una distancia " +
      rangeNames[h.range] +
      ". Reserva " +
      kit.reserve +
      " para responder a la presión. Sal si no tienes cobertura ni apoyo.",
    ...(!biggest
      ? [
          "Aún no hay enemigos identificados. Guarda " +
            kit.ultimate +
            " hasta confirmar que tu equipo puede seguirte.",
        ]
      : []),
    ...(easy.length
      ? ["A tu favor · " + easy.map((x) => x.hero.name).join(", ")]
      : []),
    ...(risks.length
      ? ["Amenazas · " + risks.map((x) => x.hero.name).join(", ")]
      : []),
    ...foes.map(
      (x) =>
        x.hero.name +
        " (" +
        x.score +
        ") · " +
        x.reason +
        ". Tras " +
        abilities[x.hero.id].reserve +
        ", aprovecha su recarga para recuperar terreno.",
    ),
    ...foes.map(
      ({ hero }) =>
        hero.name +
        " · " +
        abilities[hero.id].ultimate +
        ". " +
        (response[hero.id] ?? "Avisa al equipo antes de que se active."),
    ),
    ...(team.length ? ["Estilo aliado · " + formation(team)] : []),
    ...(foes.length ? ["Estilo rival · " + formation(foes)] : []),
    ...r.context.map((x) => x.reason),
    ...team.map(
      (x) =>
        x.hero.name +
        " (" +
        x.score +
        ") · " +
        x.reason +
        ". Coordina tu acción con " +
        abilities[x.hero.id].reserve +
        ".",
    ),
    ...(team.some((x) => x.hero.role === "support")
      ? [
          "Protege a " +
            team.find((x) => x.hero.role === "support")!.hero.name +
            " si le cierran la retirada.",
        ]
      : []),
  ];
  return {
    plan,
    position: positioning(h, m),
    focus,
    synergy,
    warning,
    details: [...new Set(details)].filter((x) => x !== synergy),
  };
}
