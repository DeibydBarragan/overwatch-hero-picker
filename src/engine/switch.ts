import type { Result } from "../types";
import { abilities } from "../data";
export const signed = (n: number) => (n > 0 ? "+" + n : String(n));
export function switchAdvice(
  current: Result,
  best: Result | undefined,
  charge: number,
) {
  const name = current.hero.name;
  const keep = "Mantén a " + name;
  const gap = best ? best.score - current.score : 0;
  // La carga es un coste de oportunidad estimado, no una regla de transferencia del juego.
  const threshold = 7 + Math.round(Math.min(100, Math.max(0, charge)) / 10);
  if (!best)
    return {
      title: "Jugando con " + name,
      detail: "Añade un favorito disponible para comparar.",
      gap,
      threshold,
    };
  if (current.tactical === null)
    return {
      title: "Falta información",
      detail:
        "Indica un mapa o héroes y comprueba los pesos activos para evaluar el cambio.",
      gap,
      threshold,
    };
  if (gap <= 0)
    return {
      title: keep,
      detail:
        best.hero.id === current.hero.id
          ? "Ya encabeza tu ranking."
          : "Ningún favorito disponible mejora tu puntuación.",
      gap,
      threshold,
    };
  const gain = best.hero.name + " aporta " + signed(gap) + " pts.";
  if (gap < 7)
    return {
      title: keep,
      detail: gain + " La mejora queda por debajo del margen de 7 pts.",
      gap,
      threshold,
    };
  if (gap < threshold)
    return {
      title: "Espera antes de cambiar",
      detail:
        gain +
        " Con " +
        charge +
        " % de " +
        abilities[current.hero.id].ultimate +
        ", el margen sube a " +
        threshold +
        " pts. Reevalúa después de usarla.",
      gap,
      threshold,
    };
  const risk = current.opponents.find(
    (x) =>
      x.score < 40 &&
      best.opponents.some((y) => y.hero === x.hero && y.score > x.score),
  );
  return {
    title: "Cambia a " + best.hero.name,
    detail:
      gain +
      " Margen requerido: " +
      threshold +
      " pts." +
      (risk ? " Mejora el cruce con " + risk.hero.name + "." : ""),
    gap,
    threshold,
  };
}
