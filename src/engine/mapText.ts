import { maps } from "../data";
import { mapAliases } from "../data/mapAliases";

const clean = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      prev = keep;
    }
  }
  return row[b.length];
}

const similarity = (a: string, b: string) =>
  1 - distance(a, b) / Math.max(a.length, b.length, 1);

/**
 * Busca el mapa que corresponde a un texto leído de una captura.
 * Devuelve su id, o "" si ninguno se parece lo bastante.
 */
export function matchMap(text: string): string {
  const read = clean(text);
  if (read.length < 3) return "";
  // El lector suele añadir símbolos sueltos del icono: se prueba cada tramo.
  const words = read.split(" ");
  const pieces = new Set<string>([read]);
  for (let i = 0; i < words.length; i++)
    for (let j = i + 1; j <= words.length; j++)
      pieces.add(words.slice(i, j).join(" "));
  let best = { id: "", score: 0 };
  for (const map of maps) {
    for (const name of [map.name, ...(mapAliases[map.id] ?? [])]) {
      const target = clean(name);
      for (const piece of pieces) {
        if (piece.length < 3) continue;
        const score = similarity(piece, target);
        if (score > best.score) best = { id: map.id, score };
      }
    }
  }
  return best.score >= 0.75 ? best.id : "";
}
