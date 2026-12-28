import { describe, it, expect } from "vitest";
import { byId, heroes } from "../data";
import { duels, interceptable } from "../data/interactions";
import { initial, empty, reconcile } from "../store/state";
import { evaluate, recommend } from "../engine/recommendation";
import { has, opponents } from "../engine/pairs";
import { formation, impact, teamAdvice } from "../engine/composition";
import { switchAdvice } from "../engine/switch";
describe("Presión contextual", () => {
  it("mantiene una sola regla por pareja y simetría de las estimaciones", () => {
    const keys = new Set();
    for (const [a, b, points] of duels) {
      const key = [a, b].sort().join("/");
      expect(keys.has(key)).toBe(false);
      keys.add(key);
      expect(opponents[a][b]).toMatchObject({
        specific: true,
        score: 50 + points,
      });
      expect(opponents[b][a].score).toBe(50 - points);
    }
    for (const h of heroes) expect(opponents[h.id][h.id].score).toBe(50);
  });
  it("separa alcance de tipo de ataque", () => {
    for (const id of interceptable) expect(byId[id]).toBeTruthy();
    expect(has(byId.reaper, "interceptable")).toBe(true);
    expect(has(byId.zarya, "interceptable")).toBe(false);
    expect(opponents.dva.domina.reason).toContain("fotones");
  });
  it("no deduce una composición de una sola posición", () => {
    const one = evaluate(byId.ana, initial, {
      ...empty,
      enemies: { tank0: "winston" },
    });
    expect(formation(one.opponents)).toBe("Por definir");
    expect(one.context).toHaveLength(0);
    expect(impact(one, "winston")).toBeNull();
    const two = evaluate(byId.ana, initial, {
      ...empty,
      enemies: { tank0: "winston", damage0: "genji" },
    });
    expect(formation(two.opponents)).toBe("Dive vertical");
    expect(two.context[0].points).toBeLessThan(0);
    expect(
      evaluate(byId.ana, initial, {
        ...empty,
        enemies: { tank0: "winston", support0: "kiriko" },
      }).context,
    ).toHaveLength(0);
    expect(
      evaluate(byId.brigitte, initial, {
        ...empty,
        enemies: { tank0: "winston", damage0: "genji" },
      }).context[0].points,
    ).toBeGreaterThan(0);
    expect(impact(two, "genji")).toBe(two.counter! - one.counter!);
    expect(formation([opponents.ana.tracer, opponents.ana.zarya])).toBe(
      "Híbrida",
    );
  });
  it("avisa de una debilidad visible y la retira al cubrirla", () => {
    const m = { ...empty, enemies: { damage0: "pharah" } };
    expect(teamAdvice(evaluate(byId.ramattra, initial, m))).toContain("aérea");
    expect(
      teamAdvice(
        evaluate(byId.ramattra, initial, { ...m, allies: { damage0: "ashe" } }),
      ),
    ).toBe("");
  });
  it("valora ataque y defensa en función del terreno", () => {
    const m = { ...empty, map: "havana" };
    expect(
      evaluate(byId.widowmaker, initial, { ...m, side: "Defensa" }).map,
    ).toBeGreaterThan(evaluate(byId.widowmaker, initial, m).map!);
  });
});
describe("Cambio de héroe", () => {
  const m = { ...empty, current: "winston", charge: 95 };
  it("compara al actual fuera de la lista y respeta bloqueos", () => {
    const { ranking, current } = recommend(initial, m);
    expect(current?.hero.id).toBe("winston");
    expect(ranking.map((x) => x.hero.id)).not.toContain("winston");
    expect(reconcile({ ...m, banned: ["winston"] }, initial)).toMatchObject({
      current: "",
      charge: 0,
    });
    expect(reconcile(m, { ...initial, role: "damage" })).toMatchObject({
      current: "",
      charge: 0,
    });
    expect(
      reconcile(
        { ...m, allies: { tank0: "winston" } },
        { ...initial, format: 6 },
      ),
    ).toMatchObject({ current: "", charge: 0 });
  });
  it("sube el margen con la definitiva, mantiene en empate y permite cambios claros", () => {
    const a = { ...evaluate(byId.winston, initial, m), score: 65 };
    const b = { ...evaluate(byId.orisa, initial, m), score: 76 };
    expect(switchAdvice(a, b, 0).title).toBe("Cambia a Orisa");
    expect(switchAdvice(a, b, 100).title).toContain("Espera");
    expect(switchAdvice(a, { ...b, score: 82 }, 100).title).toBe(
      "Cambia a Orisa",
    );
    expect(switchAdvice(a, a, 0).title).toContain("Mantén");
    expect(switchAdvice(a, undefined, 0).title).toContain("Jugando");
  });
  it("evita recomendar un cambio solo por dominio", () => {
    const { current, ranking } = recommend(
      { ...initial, mastery: { winston: 5, dva: 100 }, priority: true },
      { ...m, map: "" },
    );
    expect(switchAdvice(current!, ranking[0], 0).title).toBe(
      "Falta información",
    );
  });
});
