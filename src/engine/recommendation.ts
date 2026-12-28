import {
  abilities,
  arena,
  byId,
  directional,
  heroes,
  statistics,
  sources,
} from "../data";
import { clamp, has, mean, opponents, partners } from "./pairs";
import { adjustedCounter } from "./composition";
import type {
  Hero,
  Match,
  Preferences,
  Result,
  Weights,
  Arena,
  Stat,
  Format,
} from "../types";

export function blend(values: (number | null)[], weights: Weights) {
  let sum = 0,
    count = 0;
  values.forEach((v, i) => {
    if (v !== null) {
      count += weights[i];
      sum += weights[i] * v;
    }
  });
  return count ? sum / count : null;
}
export function mapScore(h: Hero, m: Arena, match: Match, stat?: Stat) {
  const vertical = has(h, "vertical"),
    mobile = has(h, "mobile");
  const close = h.style === "Brawl",
    far = h.style === "Poke";
  const compatible = 5 - Math.abs(m.distance - (h.range * 2 - 1));
  const verticality = (m.highground + m.height) / 2;
  const position = vertical ? verticality : 5 - verticality;
  const terrain = close
    ? (m.indoors + m.choke) / 2
    : far
      ? (m.open + m.cover) / 2
      : (m.flank + m.rotation) / 2;
  const side = directional(m)
    ? match.side === "Ataque"
      ? mobile || has(h, "barrier")
        ? 2 +
          Number(m.flank >= 4 && mobile) * 2 +
          Number(m.open >= 4 && has(h, "barrier")) * 2
        : 0
      : far || has(h, "guard")
        ? 2 +
          Number(far && m.distance >= 4) * 2 +
          Number(m.choke >= 4 && has(h, "guard")) * 2
        : 0
    : 0;
  const phase = match.section
    ? match.section === "Punto C" || match.section === "Tramo final"
      ? Number(close || has(h, "area")) * 4
      : match.section === "Punto A" || match.section === "Centro"
        ? Number(mobile || far) * 3
        : Number(mobile || has(h, "guard")) * 2
    : 0;
  const evidence = stat ? Math.max(-4, Math.min(4, (stat.win - 50) * 0.45)) : 0;
  const control = (has(h, "area") || has(h, "barrier")) && m.choke >= 4 ? 5 : 0;
  return clamp(
    16 +
      m.styles[h.style] * 6 +
      compatible * 3 +
      terrain * 4 +
      position * 2 +
      (mobile ? m.rotation : m.cover) +
      side +
      phase +
      control +
      evidence,
  );
}
export function confidence(
  enemies: number,
  allies: number,
  map: boolean,
  f: Format,
  stat?: Stat,
  asOf = sources.date,
) {
  const age = Math.max(
    0,
    (Date.parse(asOf) - Date.parse(sources.date)) / 86400000,
  );
  const points =
    (40 * enemies) / f +
    (28 * allies) / (f - 1) +
    Number(map) * 22 +
    (stat ? 5 + Math.min(5, (stat.sample ?? 0) / 1000) : 0) -
    Math.min(20, age / 5);
  return points >= 78 ? "Alta" : points >= 40 ? "Media" : "Baja";
}
export function evaluate(
  h: Hero,
  p: Preferences,
  m: Match,
  asOf?: string,
): Result {
  const resolve = (team: Record<string, string>) =>
    Object.values(team).filter((id) => Object.hasOwn(byId, id));
  const foes = resolve(m.enemies)
    .map((id, index) => ({ ...opponents[h.id][id], slot: index }))
    .sort((a, b) => a.score - b.score);
  const allies = resolve(m.allies)
    .map((id) => partners[h.id][id])
    .sort((a, b) => b.score - a.score);
  const field = arena(m.map);
  const stat = statistics[p.format].maps[m.map]?.values[h.id];
  const { counter, context } = adjustedCounter(h, foes),
    map = field ? mapScore(h, field, m, stat) : null,
    synergy = allies.length ? clamp(mean(allies)) : null;
  const mastery = p.mastery[h.id] ?? 50;
  const values = [counter, map, synergy];
  const weights = p.weights[h.role][p.format];
  const tactical = blend(values, weights);
  const severe = foes.some((f) => f.score < 25);
  const part = p.priority
    ? Math.min(p.influence / 100, severe ? 0.08 : 0.4)
    : 0;
  const score =
    tactical === null
      ? part
        ? mastery
        : 50
      : clamp(tactical * (1 - part) + mastery * part);
  const reasons = ["Counters", "Mapa", "Sinergia"];
  const factors = values
    .map((v, i) => ({ v, i, w: weights[i] }))
    .filter((x) => x.v !== null && x.w)
    .sort((a, b) => b.w - a.w || Number(b.v) - Number(a.v));
  const explanation =
    tactical === null
      ? part
        ? "Solo se usa tu dominio personal."
        : "Orientación general sin factores activos. Se prioriza el principal en empates."
      : "Aporte al total antes del dominio · " +
        factors
          .map(
            (f) =>
              reasons[f.i] +
              " " +
              Math.round(
                (Number(f.v) * f.w) / factors.reduce((sum, x) => sum + x.w, 0),
              ) +
              " pts.",
          )
          .join(" · ") +
        (part ? " Tu dominio aporta un " + Math.round(part * 100) + " %." : "");
  const good = foes.filter((f) => f.score >= 65).at(-1),
    bad = foes.find((f) => f.score < 45);
  return {
    hero: h,
    context,
    tactical,
    score,
    counter,
    map,
    synergy,
    mastery,
    confidence:
      tactical === null
        ? "Baja"
        : confidence(foes.length, allies.length, !!field, p.format, stat, asOf),
    opponents: foes,
    partners: allies,
    stat,
    explanation,
    pros: good ? good.reason : (allies[0]?.reason ?? h.plan),
    cons: bad ? bad.reason : weakness(h),
  };
}
export function weakness(h: Hero) {
  if (has(h, "absorb"))
    return "Los rayos y los ataques cuerpo a cuerpo pueden superar la absorción.";
  if (h.range === 1)
    return "Pierde presión ante rivales que mantienen la distancia.";
  if (has(h, "flying"))
    return "En vuelo queda expuesto al fuego preciso a distancia.";
  if (has(h, "static"))
    return "Cuesta escapar si el rival cierra la distancia por dos ángulos.";
  return (
    "Si gastas " +
    abilities[h.id].reserve +
    " demasiado pronto, quedas expuesto en el siguiente intercambio."
  );
}
export function recommend(p: Preferences, m: Match, asOf?: string) {
  const excluded = new Set([
    ...m.banned,
    ...m.unavailable,
    ...Object.values(m.allies),
  ]);
  const pool = p.pool[p.role];
  const all = heroes
    .filter((h) => h.role === p.role && !excluded.has(h.id))
    .map((h) => evaluate(h, p, m, asOf));
  const order = (r: Result) =>
    r.hero.id === p.main[p.role] ? -1 : pool.indexOf(r.hero.id);
  all.sort((a, b) => b.score - a.score || order(a) - order(b));
  const ranking = all.filter((r) => pool.includes(r.hero.id));
  ranking.forEach((r, i) => {
    const prev = ranking[i - 1];
    const note = prev
      ? prev.score === r.score
        ? "Empate resuelto por héroe principal y orden de favoritos. "
        : prev.score - r.score + " pts. por debajo de " + prev.hero.name + ". "
      : "";
    r.explanation = note + r.explanation;
  });
  const alternatives = all
    .filter(
      (r) =>
        !pool.includes(r.hero.id) &&
        ranking.length &&
        r.score >= ranking[0].score + 10,
    )
    .slice(0, 3);
  const current = all.find((r) => r.hero.id === m.current);
  return {
    ranking,
    alternatives: alternatives.filter((r) => r !== current),
    current,
  };
}
export const grade = (n: number) =>
  n >= 85
    ? "Excelente elección"
    : n >= 70
      ? "Muy buena elección"
      : n >= 55
        ? "Buena elección"
        : n >= 40
          ? "Elección situacional"
          : "Elección desfavorable";
export function compare(a: Result, b: Result) {
  return [a.score, a.counter, a.map, a.synergy, a.mastery].map((x, i) => {
    const y = [b.score, b.counter, b.map, b.synergy, b.mastery][i];
    return {
      label: ["Compatibilidad", "Counters", "Mapa", "Sinergia", "Dominio"][i],
      x,
      y,
      diff: x === null || y === null ? null : x - y,
    };
  });
}
