import type { Hero, Pair, Style, Result } from "../types";
import { has, counterScore, clamp } from "./pairs";
const divers = (team: Pair[]) =>
  team.filter(({ hero }) => hero.style === "Dive" && hero.role !== "support")
    .length;

export function formation(team: Pair[]) {
  if (team.length < 2) return "Por definir";
  const styles: Style[] = ["Dive", "Poke", "Brawl"];
  const majority = styles.find(
    (style) =>
      team.filter((x) => x.hero.style === style).length > team.length / 2,
  );
  if (!majority) return "Híbrida";
  const count = (trait: string) =>
    team.filter((x) => has(x.hero, trait)).length;
  if (majority === "Dive" && count("vertical") >= 2) return "Dive vertical";
  if (majority === "Poke" && count("long") >= 2) return "Poke a distancia";
  if (majority === "Brawl" && count("speed")) return "Brawl rápido";
  return majority;
}

// Solo las amenazas visibles generan ajustes. La matriz mantiene los duelos individuales.
export function pressure(h: Hero, foes: Pair[]) {
  const effects: Result["context"] = [];
  const count = (t: string) => foes.filter((x) => has(x.hero, t)).length;
  if (divers(foes) >= 2) {
    if (has(h, "static") && !has(h, "peel"))
      effects.push({
        points: has(h, "cc") ? -3 : -6,
        reason: "Dos rivales de Dive pueden cerrar tus rutas de escape.",
      });
    else if (has(h, "peel") || has(h, "cc"))
      effects.push({
        points: 5,
        reason:
          "Puedes frenar entradas consecutivas y proteger la retaguardia.",
      });
  }
  if (count("long") >= 2) {
    if (has(h, "barrier") || (has(h, "vertical") && has(h, "mobile")))
      effects.push({
        points: 4,
        reason: "Puedes cortar o disputar varias líneas de tiro largas.",
      });
    else if (h.range === 1 && !has(h, "mobile"))
      effects.push({
        points: -5,
        reason:
          "Te costará atravesar el fuego cruzado para llegar a corta distancia.",
      });
  }
  if (count("Brawl") >= 2 && has(h, "area"))
    effects.push({
      points: 4,
      reason:
        "La presión en zona castiga a varios rivales de corto alcance si avanzan juntos.",
    });
  if (count("flying") >= 2) {
    if (has(h, "aircheck"))
      effects.push({
        points: 5,
        reason: "Puedes disputar más de un objetivo aéreo.",
      });
    else if (h.range === 1)
      effects.push({
        points: -6,
        reason: "Dos rivales aéreos pueden mantener la distancia.",
      });
  }
  return effects;
}
export function adjustedCounter(h: Hero, foes: Pair[]) {
  const base = counterScore(foes);
  const context = pressure(h, foes);
  const extra = context.reduce((s, x) => s + x.points, 0);
  return {
    counter:
      base === null ? null : clamp(base + Math.max(-10, Math.min(10, extra))),
    context,
  };
}
export function impact(r: Result, id: string) {
  const others = r.opponents.filter((x) => x.hero.id !== id);
  const without = adjustedCounter(r.hero, others).counter;
  return without === null || r.counter === null ? null : r.counter - without;
}
export function teamAdvice(r: Result) {
  const { hero, partners, opponents } = r;
  const known = [hero, ...partners.map((x) => x.hero)];
  const covers = (trait: string) => known.some((h) => has(h, trait));
  const count = (trait: string) =>
    opponents.filter((x) => has(x.hero, trait)).length;
  if (count("flying") && !covers("aircheck"))
    return "Entre los aliados conocidos falta presión aérea. Pide ayuda para vigilar el vuelo y pelea bajo techo.";
  if (divers(opponents) >= 2 && !covers("peel") && !covers("cc"))
    return "Falta protección cercana entre los héroes conocidos. Mantén a los apoyos juntos y guarda una salida.";
  if (count("long") >= 2 && !covers("barrier") && !covers("absorb"))
    return "Sin cobertura frontal confirmada, cruza de esquina en esquina y evita la línea principal.";
  if (count("anti") && known.some((h) => has(h, "sustain")) && !covers("clean"))
    return "Sin limpieza confirmada, espera a que pase la reducción de curación antes de volver a entrar.";
  if (known.length >= 3 && known.every((h) => h.range === 1))
    return "El grupo conocido depende de la corta distancia. Coordina una entrada por cobertura.";
  return "";
}
