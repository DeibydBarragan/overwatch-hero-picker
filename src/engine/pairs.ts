import { heroes } from "../data";
import {
  combos,
  counters,
  duels,
  links,
  type Rule,
  interceptable,
} from "../data/interactions";
import type { Hero, Pair } from "../types";
export const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
export function has(h: Hero, t: string) {
  if (t === "static")
    return !h.traits.includes("mobile") && !h.traits.includes("vertical");
  if (t === "interceptable") return interceptable.has(h.id);
  return [
    h.role,
    h.style,
    h.range === 1 ? "short" : h.range === 3 ? "long" : "mid",
    ...h.traits,
  ].includes(t);
}
function rules(a: Hero, b: Hero, table: Rule[], both = false) {
  return table.filter(
    ([x, y]) => (has(a, x) && has(b, y)) || (both && has(a, y) && has(b, x)),
  );
}
const total = (r: Rule[]) => r.reduce((n, row) => n + row[2], 0);
const explicit = (a: Hero, b: Hero, rows: Rule[]) =>
  rows.find(([x, y]) => a.id === x && b.id === y);
function matchup(a: Hero, b: Hero): Pair {
  const direct = explicit(a, b, duels),
    reverse = explicit(b, a, duels);
  const plus = rules(a, b, counters),
    minus = rules(b, a, counters);
  const delta =
    direct?.[2] ??
    (reverse
      ? -reverse[2]
      : Math.max(-40, Math.min(40, total(plus) - total(minus))));
  const score = clamp(50 + delta);
  const main = (delta >= 0 ? plus : minus).sort((x, y) => y[2] - x[2])[0];
  const reason =
    direct?.[3] ??
    reverse?.[3] ??
    (delta === 0 || !main
      ? "Sin ventaja táctica clara"
      : (delta > 0 ? a.name : b.name) + " · " + main[3]);
  const weight =
    (a.role === "tank" && b.role === "tank"
      ? 1.45
      : a.role === "support" && b.style === "Dive"
        ? 1.4
        : a.role === "damage" && b.role === "support"
          ? 1.15
          : 1) *
    (1 + Math.max(0, -delta) / 38);
  return { hero: b, score, reason, weight, specific: !!(direct || reverse) };
}
function link(a: Hero, b: Hero): Pair {
  const combo = explicit(a, b, combos) ?? explicit(b, a, combos);
  const list = rules(a, b, links, true).sort((x, y) => y[2] - x[2]);
  const same = a.style === b.style;
  const complement =
    a.role === "support" &&
    b.role === "support" &&
    has(a, "heal") !== has(b, "heal");
  const score = clamp(
    53 +
      (combo?.[2] ?? Math.min(total(list), 32)) +
      (same ? 9 : 0) +
      (complement ? 8 : 0),
  );
  const reason =
    combo?.[3] ??
    list[0]?.[3] ??
    (same
      ? "Comparten el ritmo de " + a.style
      : "Cubren ángulos distintos si coordinan el avance");
  return {
    hero: b,
    score,
    reason,
    weight:
      b.role === "tank"
        ? a.role === "tank"
          ? 2
          : 1.4
        : a.role === "support" && b.role === "support"
          ? 1.5
          : 1,
  };
}
function matrix(f: typeof matchup): Record<string, Record<string, Pair>> {
  return Object.fromEntries(
    heroes.map((h) => [
      h.id,
      Object.fromEntries(heroes.map((b) => [b.id, f(h, b)])),
    ]),
  );
}
export const opponents = matrix(matchup),
  partners = matrix(link);
export const mean = (pairs: Pair[]) =>
  pairs.reduce((s, p) => s + p.score * p.weight, 0) /
  pairs.reduce((s, p) => s + p.weight, 0);
export function counterScore(pairs: Pair[]) {
  if (!pairs.length) return null;
  const min = Math.min(...pairs.map((p) => p.score));
  const pressure =
    Math.max(0, pairs.filter((p) => p.score < 35).length - 1) * 4;
  return clamp(0.7 * mean(pairs) + 0.3 * min - pressure);
}
