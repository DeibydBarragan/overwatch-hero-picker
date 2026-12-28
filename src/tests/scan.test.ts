import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as ort from "onnxruntime-web";
import { byId } from "../data";
import { applyScan } from "../engine/applyScan";
import { matchMap } from "../engine/mapText";
import { createEmbedder } from "../engine/embedder";
import {
  parseRefs,
  recognize,
  type RefMeta,
  type Scan,
  type Slot,
} from "../engine/recognize";
import { findHeader, locate, resample, type Img } from "../engine/vision";
import { empty, initial, positions } from "../store/state";
import { decodePng } from "./png";

const root = join(import.meta.dirname, "..", "..");
const heroPng = (id: string) =>
  decodePng(join(root, "public", "heroes", id + ".png"));

/** Tabla de puntuación sintética: barra de equipo, retratos y filas de fondo. */
function table(ids: string[], mine = -1, stripe = [2, 185, 248]): Img {
  const W = 620;
  const rowH = 72;
  const top = 20;
  const H = top * 2 + ids.length * (rowH + 2);
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) data.set([14, 19, 30, 255], i * 4);
  const put = (x: number, y: number, c: number[]) =>
    data.set([...c, 255], (y * W + x) * 4);
  ids.forEach((id, i) => {
    const y0 = top + i * (rowH + 2);
    const body = i === mine ? [6, 127, 171] : [7, 79, 108];
    for (let y = y0; y < y0 + rowH; y++)
      for (let x = 40; x < W - 20; x++) {
        if (x < 70) put(x, y, stripe);
        else put(x, y, body);
      }
    const ref = heroPng(id);
    const art = resample(
      ref,
      256 * 0.08,
      256 * 0.08,
      256 * 0.84,
      256 * 0.84,
      rowH,
      rowH,
    );
    for (let y = 0; y < rowH; y++)
      for (let x = 0; x < rowH; x++)
        put(70 + x, y0 + y, [
          art[(y * rowH + x) * 3],
          art[(y * rowH + x) * 3 + 1],
          art[(y * rowH + x) * 3 + 2],
        ]);
  });
  return { width: W, height: H, data };
}

describe("Captura de la tabla", () => {
  it("encuentra las cinco filas y la fila propia", () => {
    const found = locate(
      table(["reinhardt", "echo", "lifeweaver", "mercy", "kiriko"], 2),
    );
    expect(found.layout).toBe("tabla");
    expect(found.groups).toHaveLength(1);
    expect(found.groups[0].team).toBe("allies");
    expect(found.groups[0].boxes).toHaveLength(5);
    expect(found.mine).toBe(2);
    for (const b of found.groups[0].boxes)
      expect(Math.abs(b.size - 72)).toBeLessThan(8);
  });
  it("encuentra a los aliados con barra verde", () => {
    const found = locate(
      table(["reinhardt", "echo", "lifeweaver", "mercy", "kiriko"], -1, [
        0, 185, 0,
      ]),
    );
    expect(found.groups.find((g) => g.team === "allies")?.boxes).toHaveLength(
      5,
    );
  });
  it("no encuentra nada en una imagen sin tabla", () => {
    const blank: Img = {
      width: 300,
      height: 200,
      data: new Uint8ClampedArray(300 * 200 * 4).fill(40),
    };
    expect(locate(blank).layout).toBe("ninguno");
  });
  it("reconoce los héroes con el modelo local", async () => {
    const ids = ["reinhardt", "echo", "lifeweaver", "mercy", "kiriko"];
    const meta = JSON.parse(
      readFileSync(join(root, "public/models/refs.json"), "utf8"),
    ) as RefMeta;
    const refs = parseRefs(
      meta,
      new Uint8Array(readFileSync(join(root, "public/models/refs.bin"))),
    );
    const embed = await createEmbedder(
      ort,
      new Uint8Array(readFileSync(join(root, "public/models/embed.onnx"))),
    );
    const scan = await recognize(
      table(ids),
      refs,
      embed,
      (id) => byId[id]?.role,
    );
    expect(scan.allies.map((s) => s.id)).toEqual(ids);
  }, 60000);
});

const slot = (id: string): Slot => ({
  id,
  score: 0.5,
  margin: 0.2,
  box: { x: 0, y: 0, size: 10 },
  top: [],
});
const scan = (allies: string[], enemies: string[], mine = 0): Scan => ({
  layout: "tabla",
  allies: allies.map(slot),
  enemies: enemies.map(slot),
  mine,
  side: "",
  mapText: "",
});

describe("Aplicar la captura a la partida", () => {
  it("coloca tu héroe, a los aliados y a los enemigos por rol", () => {
    const r = applyScan(
      scan(
        ["domina", "shion", "sierra", "mercy", "kiriko"],
        ["dva", "freja", "genji", "moira", "mizuki"],
      ),
      initial,
      empty,
    );
    expect(r.p.role).toBe("tank");
    expect(r.p.format).toBe(5);
    expect(r.m.current).toBe("domina");
    expect(Object.values(r.m.allies).sort()).toEqual([
      "kiriko",
      "mercy",
      "shion",
      "sierra",
    ]);
    expect(Object.values(r.m.enemies).sort()).toEqual([
      "dva",
      "freja",
      "genji",
      "mizuki",
      "moira",
    ]);
    for (const [k, id] of Object.entries(r.m.allies))
      expect(
        positions(r.p.role, r.p.format, "allies").find((s) => s.key === k)
          ?.role,
      ).toBe(byId[id].role);
  });
  it("cambia tu rol según tu héroe", () => {
    const r = applyScan(
      scan(["mercy", "domina", "shion", "sierra", "kiriko"], []),
      initial,
      empty,
    );
    expect(r.p.role).toBe("support");
    expect(r.m.current).toBe("mercy");
    expect(Object.keys(r.m.allies)).toHaveLength(4);
  });
  it("conserva a los enemigos si la captura no los muestra", () => {
    const before = { ...empty, enemies: { tank0: "dva" } };
    const r = applyScan(
      scan(["domina", "shion", "sierra", "mercy", "kiriko"], []),
      initial,
      before,
    );
    expect(r.m.enemies).toEqual({ tank0: "dva" });
  });
  it("reemplaza a los enemigos si la captura los muestra, aunque no se vean", () => {
    const before = { ...empty, enemies: { tank0: "dva" } };
    const r = applyScan(
      scan(
        ["domina", "shion", "sierra", "mercy", "kiriko"],
        ["", "", "", "", ""],
      ),
      initial,
      before,
    );
    expect(r.m.enemies).toEqual({});
  });
  it("avisa si no hay retratos", () => {
    const r = applyScan(
      {
        layout: "ninguno",
        allies: [],
        enemies: [],
        mine: -1,
        side: "",
        mapText: "",
      },
      initial,
      empty,
    );
    expect(r.m).toBe(empty);
    expect(r.message).toMatch(/No encontré/);
  });
});

describe("Nombre del mapa", () => {
  it("reconoce el mapa aunque el lector añada ruido", () => {
    expect(matchMap("RUTA 66")).toBe("route-66");
    expect(matchMap("—- > RUTA 66\n")).toBe("route-66");
    expect(matchMap("ESCOLTA RUTA 66 TIEMPO 0 38")).toBe("route-66");
    expect(matchMap("Torre de Lijiang")).toBe("lijiang-tower");
    expect(matchMap("Puesto de vigilancia: Gibraltar")).toBe(
      "watchpoint-gibraltar",
    );
    expect(matchMap("Kings Row")).toBe("kings-row");
  });
  it("no inventa un mapa", () => {
    expect(matchMap("")).toBe("");
    expect(matchMap("XQZ")).toBe("");
    expect(matchMap("PREPARATE PARA ATACAR")).toBe("");
  });
  it("lee ataque o defensa por el color de la etiqueta", () => {
    const W = 800;
    const H = 450;
    const paint = (rgb: number[]) => {
      const data = new Uint8ClampedArray(W * H * 4);
      for (let i = 0; i < W * H; i++) data.set([20, 24, 30, 255], i * 4);
      for (let y = 50; y < 75; y++)
        for (let x = 70; x < 140; x++) data.set([...rgb, 255], (y * W + x) * 4);
      return { width: W, height: H, data };
    };
    const atk = findHeader(paint([235, 46, 84]));
    expect(atk?.side).toBe("Ataque");
    expect(atk?.map.y).toBeGreaterThanOrEqual(75);
    expect(findHeader(paint([40, 130, 255]))?.side).toBe("Defensa");
    expect(findHeader(paint([20, 24, 30]))).toBeNull();
  });
  it("pone el mapa y el lado en la partida", () => {
    const s: Scan = {
      ...scan(["domina", "shion", "sierra", "mercy", "kiriko"], []),
      side: "Defensa",
      mapText: "— RUTA 66",
    };
    const r = applyScan(s, initial, {
      ...empty,
      map: "kings-row",
      section: "Punto A",
    });
    expect(r.m.map).toBe("route-66");
    expect(r.m.side).toBe("Defensa");
    expect(r.m.section).toBe("");
    expect(r.message).toMatch(/Route 66/);
  });
  it("conserva el mapa si no se reconoce el texto", () => {
    const s: Scan = {
      ...scan(["domina", "shion", "sierra", "mercy", "kiriko"], []),
      mapText: "???",
    };
    expect(applyScan(s, initial, empty).m.map).toBe(empty.map);
  });
});
