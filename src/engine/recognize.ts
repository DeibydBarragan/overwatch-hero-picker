import {
  LAB_LENGTH,
  labFeature,
  locate,
  lowPatch,
  maskBadge,
  netInput,
  refWindows,
  type Box,
  type Img,
  type Kind,
  textImage,
  type RoleName,
} from "./vision.ts";

/** Convierte un tensor de entrada en el vector de la red, ya normalizado. */
export type Embedder = (input: Float32Array) => Promise<Float32Array>;

/** Avance de una lectura, para mostrarlo en pantalla. */
export interface Progress {
  stage: "cargando" | "detectado" | "leyendo" | "listo";
  layout?: "tabla" | "seleccion";
  /** Retratos leídos y totales de cada equipo. */
  allies: [number, number];
  enemies: [number, number];
}

export interface RefMeta {
  ids: string[];
  variants: number;
  dim: number;
  scale: number;
  labLength: number;
}
export interface RefData extends RefMeta {
  emb: Uint8Array;
  lab: Uint8Array;
}
export interface Slot {
  /** Héroe reconocido, o "" si no hay una coincidencia fiable. */
  id: string;
  score: number;
  margin: number;
  box: Box;
  top: { id: string; score: number }[];
}
export interface Scan {
  layout: "tabla" | "seleccion" | "ninguno";
  allies: Slot[];
  enemies: Slot[];
  /** Índice de tu retrato en `allies`, o -1. */
  mine: number;
  /** Ataque o defensa, si la captura lo muestra. */
  side: "" | "Ataque" | "Defensa";
  /** Texto leído del nombre del mapa, sin interpretar. */
  mapText: string;
}

/** Puntuación mínima para dar un héroe por reconocido. */
export const THRESHOLD = 0.22;
/** En la selección de héroe los espacios pendientes puntúan más alto. */
const THRESHOLD_LINEUP = 0.3;
/** Por debajo de esto nunca se acepta un héroe. */
const FLOOR = 0.12;
/** Diferencia con el segundo candidato que permite aceptar una puntuación baja. */
const MARGIN = 0.1;
/** Pequeños desplazamientos de la ventana de cada retrato. */
const JITTER = [
  { k: 1, dx: 0, dy: 0 },
  { k: 0.92, dx: 0, dy: 0 },
  { k: 1.08, dx: 0, dy: 0 },
];
/** Descuento a los héroes cuyo rol no coincide con el icono de la fila. */
const ROLE_PENALTY = 0.25;
const QUANT = 700;

function normalize(v: Float32Array) {
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  return v.map((x) => x / n);
}

/** Genera los datos de referencia a partir de los retratos de cada héroe. */
export async function buildRefs(
  images: Record<string, Img>,
  embed: Embedder,
): Promise<{ meta: RefMeta; bin: Uint8Array }> {
  const ids = Object.keys(images).sort();
  const wins = refWindows(256);
  const dim = 1280;
  const emb = new Uint8Array(ids.length * wins.length * dim);
  const lab = new Uint8Array(ids.length * wins.length * LAB_LENGTH);
  for (let h = 0; h < ids.length; h++) {
    const img = images[ids[h]];
    const side = Math.min(img.width, img.height);
    for (let v = 0; v < wins.length; v++) {
      const w = wins[v];
      const low = lowPatch(
        img,
        (w.x * side) / 256,
        (w.y * side) / 256,
        (w.size * side) / 256,
      );
      const e = normalize(await embed(netInput(low)));
      const o = (h * wins.length + v) * dim;
      for (let k = 0; k < dim; k++)
        emb[o + k] = Math.min(255, Math.max(0, Math.round(e[k] * QUANT)));
      lab.set(labFeature(low), (h * wins.length + v) * LAB_LENGTH);
    }
  }
  const bin = new Uint8Array(emb.length + lab.length);
  bin.set(emb, 0);
  bin.set(lab, emb.length);
  return {
    meta: {
      ids,
      variants: wins.length,
      dim,
      scale: QUANT,
      labLength: LAB_LENGTH,
    },
    bin,
  };
}

export function parseRefs(meta: RefMeta, bin: Uint8Array): RefData {
  const n = meta.ids.length * meta.variants;
  if (
    bin.length !== n * (meta.dim + meta.labLength) ||
    meta.labLength !== LAB_LENGTH
  )
    throw Error("Datos de referencia incompatibles");
  return {
    ...meta,
    emb: bin.subarray(0, n * meta.dim),
    lab: bin.subarray(n * meta.dim),
  };
}

/** Puntuación de un retrato contra cada héroe, la mejor de sus variantes. */
function scores(refs: RefData, e: Float32Array, lab: Uint8Array) {
  const { ids, variants, dim, labLength } = refs;
  const out = new Float32Array(ids.length).fill(-9);
  for (let h = 0; h < ids.length; h++)
    for (let v = 0; v < variants; v++) {
      const i = h * variants + v;
      let dot = 0;
      const eo = i * dim;
      for (let k = 0; k < dim; k++) dot += e[k] * refs.emb[eo + k];
      dot /= refs.scale;
      let diff = 0;
      const lo = i * labLength;
      for (let k = 0; k < labLength; k++)
        diff += Math.abs(lab[k] - refs.lab[lo + k]);
      const s = dot - diff / labLength / 50;
      if (s > out[h]) out[h] = s;
    }
  return out;
}

async function scoreBox(
  img: Img,
  box: Box,
  kind: Kind,
  role: RoleName | "",
  refs: RefData,
  embed: Embedder,
  roleOf: (id: string) => string | undefined,
) {
  const best = new Float32Array(refs.ids.length).fill(-9);
  const lows: Img[] = [];
  for (const j of JITTER) {
    const size = box.size * j.k;
    const cx = box.x + box.size / 2 + j.dx * box.size;
    const cy = box.y + box.size / 2 + j.dy * box.size;
    const low = lowPatch(img, cx - size / 2, cy - size / 2, size);
    lows.push(kind === "seleccion" ? maskBadge(low) : low);
  }
  for (const low of lows) {
    const e = normalize(await embed(netInput(low)));
    const s = scores(refs, e, labFeature(low));
    for (let h = 0; h < s.length; h++) if (s[h] > best[h]) best[h] = s[h];
  } // El icono de rol de la fila descarta casi todos los héroes de otros roles.
  if (role)
    refs.ids.forEach((id, h) => {
      if (roleOf(id) !== role) best[h] -= ROLE_PENALTY;
    });
  return best;
}

/** Asigna héroes sin repetir dentro del mismo equipo, de mayor a menor puntuación. */
function assign(
  all: Float32Array[],
  boxes: Box[],
  refs: RefData,
  threshold: number,
): Slot[] {
  const pairs: { s: number; slot: number; hero: number }[] = [];
  all.forEach((row, slot) =>
    row.forEach((s, hero) => pairs.push({ s, slot, hero })),
  );
  pairs.sort((a, b) => b.s - a.s);
  const gap = all.map((row) => {
    const s = [...row].sort((a, b) => b - a);
    return s[0] - s[1];
  });
  const chosen = new Map<number, number>();
  const used = new Set<number>();
  for (const p of pairs) {
    if (p.s < FLOOR) break;
    // Puntuación alta, o algo menor pero muy por encima del segundo.
    if (p.s < threshold && gap[p.slot] < MARGIN) continue;
    if (chosen.has(p.slot) || used.has(p.hero)) continue;
    chosen.set(p.slot, p.hero);
    used.add(p.hero);
  }
  return all.map((row, slot) => {
    const order = [...row.keys()].sort((a, b) => row[b] - row[a]);
    const top = order
      .slice(0, 3)
      .map((i) => ({ id: refs.ids[i], score: row[i] }));
    const hero = chosen.get(slot);
    return {
      id: hero === undefined ? "" : refs.ids[hero],
      score: top[0]?.score ?? 0,
      margin: top.length > 1 ? top[0].score - top[1].score : 0,
      box: boxes[slot],
      top,
    };
  });
}

export async function recognize(
  source: Img,
  refs: RefData,
  embed: Embedder,
  roleOf: (id: string) => string | undefined = () => undefined,
  readText?: (image: Img, multiline: boolean) => Promise<string>,
  onProgress?: (progress: Progress) => void,
): Promise<Scan> {
  const found = locate(source);
  const total = (team: string) =>
    found.groups.find((g) => g.team === team)?.boxes.length ?? 0;
  const done = { allies: 0, enemies: 0 };
  const report = (stage: Progress["stage"]) => {
    if (found.layout === "ninguno") return;
    onProgress?.({
      stage,
      layout: found.layout,
      allies: [done.allies, total("allies")],
      enemies: [done.enemies, total("enemies")],
    });
  };
  report("detectado");
  const scan: Scan = {
    layout: found.layout,
    allies: [],
    enemies: [],
    mine: found.mine,
    side: found.header?.side ?? "",
    mapText: "",
  };
  if (found.header && readText)
    scan.mapText = (
      await readText(
        textImage(found.img, found.header.map, 4, !!found.header.block),
        !!found.header.block,
      )
    ).trim();
  for (const g of found.groups) {
    const all: Float32Array[] = [];
    for (const [i, box] of g.boxes.entries()) {
      all.push(
        await scoreBox(found.img, box, g.kind, g.roles[i], refs, embed, roleOf),
      );
      done[g.team]++;
      report("leyendo");
    }
    scan[g.team] = assign(
      all,
      g.boxes,
      refs,
      g.kind === "seleccion" ? THRESHOLD_LINEUP : THRESHOLD,
    );
  }
  report("listo");
  return scan;
}
