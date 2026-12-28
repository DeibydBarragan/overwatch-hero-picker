import metadata from "./metadata.json";
import roster from "./heroes.json";
import arenas from "./maps.json";
import kits from "./abilities.json";
import five from "./stats5.json";
import six from "./stats6.json";
import type { Hero, Role, Format, Kit, Arena, Stats, Weights } from "../types";

export const heroes = roster as Hero[];
export const byId: Record<string, Hero> = Object.fromEntries(
  heroes.map((h) => [h.id, h]),
);
export const abilities: Record<string, Kit> = kits;
export const maps: Arena[] = arenas;
export const arena = (id: string) => maps.find((m) => m.id === id);
export const statistics: Record<Format, Stats> = {
  5: five as Stats,
  6: six as Stats,
};

export const sources = {
  ...metadata,
  displayDate: new Date(metadata.date + "T12:00:00Z").toLocaleDateString(
    "es-CO",
    { dateStyle: "long", timeZone: "UTC" },
  ),
};
export const defaults: Record<Role, Record<Format, Weights>> = {
  tank: { 5: [60, 30, 10], 6: [40, 30, 30] },
  damage: { 5: [45, 40, 15], 6: [45, 30, 25] },
  support: { 5: [35, 25, 40], 6: [35, 25, 40] },
};
export const slots: Record<Format, Record<Role, number>> = {
  5: { tank: 1, damage: 2, support: 2 },
  6: { tank: 2, damage: 2, support: 2 },
};
export const directional = (m?: Arena) =>
  !!m && ["Escort", "Hybrid"].includes(m.mode);
export const sections = (m: Arena) =>
  directional(m)
    ? ["Punto A", "Punto B", "Punto C"]
    : m.mode === "Control"
      ? ["Ronda 1", "Ronda 2", "Ronda 3"]
      : m.mode === "Push"
        ? ["Centro", "Avance", "Tramo final"]
        : ["Punto A", "Punto B", "Punto C", "Punto D", "Punto E"];
export const roleNames = { tank: "Tank", damage: "DPS", support: "Support" };
export const rangeNames = ["", "corta", "media", "larga"];
export const styleNames = {
  Brawl: "Combate cercano",
  Dive: "Inmersión",
  Poke: "Presión a distancia",
};
