import { byId, defaults, slots } from "../data";
import {
  roles,
  type Role,
  type Format,
  type Preferences,
  type Match,
  type Team,
} from "../types";
import { useState, useEffect } from "react";
export const initial: Preferences = {
  role: "tank",
  format: 5,
  pool: {
    tank: ["domina", "ramattra", "dmon", "orisa", "dva"],
    damage: [],
    support: [],
  },
  main: { tank: "domina", damage: "", support: "" },
  weights: defaults,
  priority: false,
  influence: 15,
  mastery: {},
  compact: false,
};
export const empty: Match = {
  current: "",
  charge: 0,
  map: "kings-row",
  side: "Ataque",
  section: "",
  allies: {},
  enemies: {},
  banned: [],
  unavailable: [],
};
export function positions(role: Role, format: Format, team: Team) {
  return roles.flatMap((r) =>
    Array.from(
      { length: slots[format][r] - Number(team === "allies" && r === role) },
      (_, i) => ({ role: r, key: r + i }),
    ),
  );
}
export function reconcile(match: Match, p: Preferences) {
  const next = { ...match };
  for (const team of ["allies", "enemies"] as const) {
    const valid = positions(p.role, p.format, team).map((s) => s.key);
    next[team] = Object.fromEntries(
      Object.entries(match[team]).filter(
        ([k, v]) => valid.includes(k) && v && !match.banned.includes(v),
      ),
    );
  }
  if (
    byId[next.current]?.role !== p.role ||
    [
      ...next.banned,
      ...next.unavailable,
      ...Object.values(next.allies),
    ].includes(next.current)
  ) {
    next.current = "";
    next.charge = 0;
  }
  return next;
}
export const poolLimit = 10;
export function setPool(
  p: Preferences,
  role: Role,
  ids: string[],
): Preferences {
  const pool = [...new Set(ids)]
    .filter((id) => byId[id]?.role === role)
    .slice(0, poolLimit);
  return {
    ...p,
    pool: { ...p.pool, [role]: pool },
    main: {
      ...p.main,
      [role]: pool.includes(p.main[role]) ? p.main[role] : (pool[0] ?? ""),
    },
  };
}
const validNumber = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100;
export function parseSettings(raw: string): Preferences {
  const p = JSON.parse(raw) as Preferences;
  function check(ok: boolean) {
    if (!ok) throw Error("Preferencias incompatibles");
  }
  check(
    roles.includes(p.role) &&
      [5, 6].includes(p.format) &&
      validNumber(p.influence) &&
      p.influence <= 40 &&
      typeof p.priority === "boolean" &&
      typeof p.compact === "boolean",
  );
  check(
    !!p.mastery &&
      typeof p.mastery === "object" &&
      !Array.isArray(p.mastery) &&
      Object.entries(p.mastery).every(
        ([k, v]) => Object.hasOwn(byId, k) && validNumber(v),
      ),
  );
  for (const r of roles) {
    const pool = p.pool[r];
    check(
      Array.isArray(pool) &&
        pool.length <= poolLimit &&
        new Set(pool).size === pool.length &&
        pool.every((id) => typeof id === "string" && byId[id]?.role === r),
    );
    check(pool.length ? pool.includes(p.main[r]) : p.main[r] === "");
    for (const f of [5, 6] as const) {
      const w = p.weights[r][f];
      check(Array.isArray(w) && w.length === 3 && w.every(validNumber));
    }
  }
  return p;
}
export const storageKey = "ow-picker-v1";
export function useSettings() {
  const [p, set] = useState(() => {
    try {
      return parseSettings(localStorage.getItem(storageKey) ?? "");
    } catch {
      return initial;
    }
  });
  const [failed, fail] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(p));
      fail(false);
    } catch {
      fail(true);
    }
  }, [p]);
  return { p, set, failed };
}
