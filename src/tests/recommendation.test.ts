import { describe, it, expect } from "vitest";
import {
  arena,
  heroes,
  maps,
  abilities,
  byId,
  statistics,
  roleNames,
} from "../data";
import { roles, type Match, type Format } from "../types";
import {
  empty,
  initial,
  parseSettings,
  poolLimit,
  positions,
  reconcile,
  setPool,
} from "../store/state";
import { opponents, partners, counterScore, mean } from "../engine/pairs";
import {
  recommend,
  blend,
  evaluate,
  compare,
  confidence,
  grade,
} from "../engine/recommendation";
import responses from "../data/tips/ultimate.json";
import { tips, orientation } from "../engine/tips";

const unknown = { ...empty, map: "" };
const formats: Format[] = [5, 6];
const team = (m: Partial<Match>) => ({ ...unknown, ...m });
describe("Configuración", () => {
  for (const role of roles)
    for (const format of formats) {
      it(roleNames[role] + " " + format + "v" + format, () => {
        const p = setPool(
          { ...initial, role, format },
          role,
          heroes.map((h) => h.id),
        );
        const allies = positions(role, format, "allies"),
          foes = positions(role, format, "enemies");
        expect(allies).toHaveLength(format - 1);
        expect(foes).toHaveLength(format);
        expect(allies.filter((s) => s.role === role)).toHaveLength(
          foes.filter((s) => s.role === role).length - 1,
        );
        const full = (list: typeof allies, offset: number) =>
          Object.fromEntries(
            list.map((s, i) => [
              s.key,
              heroes.filter((h) => h.role === s.role)[i + offset].id,
            ]),
          );
        const m = { ...empty, allies: full(allies, 5), enemies: full(foes, 0) };
        const result = recommend(p, m).ranking;
        expect(result.length).toBeGreaterThan(0);
        expect(result.length).toBeLessThanOrEqual(poolLimit);
        expect(
          result.every(
            (x) =>
              x.hero.role === role &&
              x.opponents.length === format &&
              x.partners.length === format - 1 &&
              x.confidence === "Alta",
          ),
        ).toBe(true);
      });
    }
  it("limita, deduplica y persiste por rol", () => {
    const p = setPool(initial, "support", [
      "ana",
      "ana",
      "dva",
      "zenyatta",
      "mercy",
      "kiriko",
      "moira",
      "lucio",
    ]);
    expect(p.pool.support).toEqual([
      "ana",
      "zenyatta",
      "mercy",
      "kiriko",
      "moira",
      "lucio",
    ]);
    expect(p.pool.support.length).toBeLessThanOrEqual(poolLimit);
    expect(p.pool.tank).toEqual(initial.pool.tank);
    expect(parseSettings(JSON.stringify(p))).toEqual(p);
    expect(setPool(p, "support", ["kiriko"]).main.support).toBe("kiriko");
    expect(() =>
      parseSettings(JSON.stringify({ ...p, mastery: { ana: 101 } })),
    ).toThrow();
    expect(() => parseSettings("{}")).toThrow();
  });
  it("descarta posiciones obsoletas y bloqueos sin tocar favoritos", () => {
    const p = { ...initial, format: 6 as const };
    const m = team({
      allies: { tank0: "ramattra" },
      enemies: { tank1: "sigma", damage0: "echo" },
      banned: ["echo", "dmon"],
      unavailable: ["dva"],
    });
    expect(reconcile(m, initial)).toMatchObject({ allies: {}, enemies: {} });
    expect(Object.keys(reconcile(m, initial).enemies)).toHaveLength(0);
    expect(
      recommend(p, reconcile(m, p))
        .ranking.map((x) => x.hero.id)
        .sort(),
    ).toEqual(["domina", "orisa"]);
    expect(recommend(p, empty).ranking).toHaveLength(5);
  });
});
describe("Cálculo y procedencia", () => {
  it("redistribuye y distingue cero de ausencia", () => {
    expect(blend([90, null, 30], [60, 30, 10])).toBeCloseTo(570 / 7);
    expect(blend([0, null, null], [1, 1, 1])).toBe(0);
    expect(blend([null, 80, null], [1, 0, 1])).toBeNull();
    expect(
      recommend(initial, empty).ranking.every(
        (r) => r.score === r.map && r.counter === null && r.synergy === null,
      ),
    ).toBe(true);
  });
  it("sin información prioriza al principal o al más dominado", () => {
    const p = { ...initial, mastery: { dva: 100 } };
    expect(recommend(p, unknown).ranking[0]).toMatchObject({
      hero: { id: "domina" },
      score: 50,
      confidence: "Baja",
    });
    expect(
      recommend({ ...p, priority: true }, unknown).ranking[0],
    ).toMatchObject({ hero: { id: "dva" }, score: 100, confidence: "Baja" });
    expect(
      evaluate(
        byId.dva,
        p,
        team({ map: "inexistente", enemies: { tank0: "sin-datos" } }),
      ).score,
    ).toBe(50);
  });
  it("pondera amenaza y penaliza counters simultáneos", () => {
    const a = opponents.dva.zarya,
      b = opponents.dva.pharah,
      c = opponents.dva.symmetra;
    expect(a.weight).toBeGreaterThan(b.weight);
    expect(counterScore([a, b])).toBe(
      Math.round(0.7 * mean([a, b]) + 0.3 * a.score),
    );
    expect(counterScore([a, c])).toBeLessThan(Math.min(a.score, c.score));
    expect(
      evaluate(
        byId.dva,
        { ...initial, priority: true, influence: 40, mastery: { dva: 100 } },
        team({ enemies: { tank0: "zarya" } }),
      ).score,
    ).toBeLessThan(30);
  });
  it("identifica interacciones cruzadas, doble tanque y combos", () => {
    expect(partners.winston.dva.score).toBeGreaterThan(85);
    expect(partners.ana.genji.reason).toContain("Hoja dragón");
    expect(orientation([partners.ana.genji, partners.ana.sigma])).toBe(
      "Híbrida",
    );
    expect(opponents.widowmaker.zenyatta.score).toBeGreaterThan(70);
    const m = team({ allies: { tank0: "winston" } });
    const p = { ...initial, format: 6 as const };
    const r = evaluate(byId.dva, p, m);
    expect(r.score).toBe(partners.dva.winston.score);
    expect(tips(r, p, m).synergy).toContain("Winston");
  });
  it("mantiene formatos separados, usa antigüedad y no fabrica estadísticas", () => {
    expect(Object.keys(statistics[5].maps)).toHaveLength(31);
    expect(evaluate(byId.dva, initial, empty).stat).toBeDefined();
    expect(
      evaluate(byId.dva, { ...initial, format: 6 }, empty).stat,
    ).toBeUndefined();
    expect(confidence(5, 4, true, 5)).toBe("Alta");
    expect(confidence(5, 4, true, 5, undefined, "2027-12-16")).toBe("Media");
    expect(arena("hanaoka")?.mode).toBe("Clash");
  });
  it("reordena, compara y personaliza consejos aun con datos parciales", () => {
    const a = recommend(initial, empty).ranking;
    const m = team({ enemies: { tank0: "zarya", damage1: "symmetra" } });
    const b = recommend(initial, m).ranking;
    expect(a.map((x) => x.score)).not.toEqual(b.map((x) => x.score));
    expect(compare(a[0], a[1])[0].diff).toBe(a[0].score - a[1].score);
    expect(compare(a[0], a[1])[1].diff).toBeNull();
    expect(tips(a[0], initial, empty).position).toContain("King’s Row");
    expect(tips(b[0], initial, m).details.join(" ")).toContain("Zarya");
    expect(grade(85)).toContain("Excelente");
  });
  it("cubre todos los pares y mapas con valores normalizados y kits válidos", () => {
    const values: number[] = [];
    for (const h of heroes) {
      expect(Object.hasOwn(responses, h.id)).toBe(true);
      const kit = abilities[h.id];
      expect(kit.abilities).toEqual(
        expect.arrayContaining([kit.reserve, kit.ultimate]),
      );
      for (const b of heroes)
        values.push(opponents[h.id][b.id].score, partners[h.id][b.id].score);
      for (const a of maps)
        for (const format of formats) {
          const r = evaluate(
            h,
            { ...initial, format },
            { ...empty, map: a.id },
          );
          values.push(r.score, r.map!);
        }
    }
    expect(values.every((x) => Number.isInteger(x) && x >= 0 && x <= 100)).toBe(
      true,
    );
  });
});
