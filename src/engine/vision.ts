/**
 * Visión local para capturas de Overwatch.
 * Este archivo solo trabaja con píxeles RGBA: localiza los retratos de la
 * captura (tabla de puntuación o selección de héroe) y prepara los datos que
 * se comparan con los retratos de referencia. No usa red ni navegador.
 */
export interface Img {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}
export interface Box {
  x: number;
  y: number;
  size: number;
}
export type Kind = "tabla" | "seleccion";
export type RoleName = "tank" | "damage" | "support";
export interface Group {
  team: "allies" | "enemies";
  kind: Kind;
  boxes: Box[];
  /** Rol que muestra el icono de cada fila, o "" si no se pudo leer. */
  roles: (RoleName | "")[];
}
export interface Layout {
  layout: Kind | "ninguno";
  groups: Group[];
  /** Índice de tu retrato dentro del grupo de aliados, o -1. */
  mine: number;
  /** Factor con el que se redujo la captura original. */
  scale: number;
  img: Img;
  /** Etiqueta de ataque o defensa y zona del nombre del mapa. */
  header: Header | null;
}

export const LOW = 72;
/** Todos los retratos pasan por esta resolución para tener la misma nitidez. */
export const BASE = 56;
export const INPUT = 96;
const GRAY = 128;

function bilinear(img: Img, fx: number, fy: number, out: number[]) {
  const x = fx - 0.5;
  const y = fy - 0.5;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const wx = x - x0;
  const wy = y - y0;
  out[0] = out[1] = out[2] = 0;
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const xx = Math.min(img.width - 1, Math.max(0, x0 + i));
      const yy = Math.min(img.height - 1, Math.max(0, y0 + j));
      const w = (i ? wx : 1 - wx) * (j ? wy : 1 - wy);
      const o = (yy * img.width + xx) * 4;
      const a = img.data[o + 3] / 255;
      out[0] += w * (img.data[o] * a + GRAY * (1 - a));
      out[1] += w * (img.data[o + 1] * a + GRAY * (1 - a));
      out[2] += w * (img.data[o + 2] * a + GRAY * (1 - a));
    }
}

/** Reescala un rectángulo de la imagen con promedio de áreas. RGB 0-255. */
export function resample(
  img: Img,
  x0: number,
  y0: number,
  w: number,
  h: number,
  ow: number,
  oh: number,
): Float32Array {
  const out = new Float32Array(ow * oh * 3);
  const sx = w / ow;
  const sy = h / oh;
  const nx = Math.min(4, Math.max(1, Math.ceil(sx)));
  const ny = Math.min(4, Math.max(1, Math.ceil(sy)));
  const tap = [0, 0, 0];
  for (let j = 0; j < oh; j++)
    for (let i = 0; i < ow; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let q = 0; q < ny; q++)
        for (let p = 0; p < nx; p++) {
          bilinear(
            img,
            x0 + (i + (p + 0.5) / nx) * sx,
            y0 + (j + (q + 0.5) / ny) * sy,
            tap,
          );
          r += tap[0];
          g += tap[1];
          b += tap[2];
        }
      const k = nx * ny;
      const o = (j * ow + i) * 3;
      out[o] = r / k;
      out[o + 1] = g / k;
      out[o + 2] = b / k;
    }
  return out;
}

function toImg(rgb: Float32Array, w: number, h: number): Img {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++)
    data.set(
      [
        Math.round(rgb[i * 3]),
        Math.round(rgb[i * 3 + 1]),
        Math.round(rgb[i * 3 + 2]),
        255,
      ],
      i * 4,
    );
  return { width: w, height: h, data };
}

/**
 * Recorta un cuadrado y lo deja en baja resolución (LOW×LOW), como lo ve el
 * juego. Los retratos de referencia pasan por el mismo camino.
 */
export function lowPatch(img: Img, x: number, y: number, size: number): Img {
  const small = toImg(resample(img, x, y, size, size, BASE, BASE), BASE, BASE);
  return toImg(resample(small, 0, 0, BASE, BASE, LOW, LOW), LOW, LOW);
}

/** Tapa la insignia de rango de la selección de héroe, abajo al centro. */
export function maskBadge(low: Img): Img {
  const data = new Uint8ClampedArray(low.data);
  let r = 0;
  let g = 0;
  let b = 0;
  const n = low.width * low.height;
  for (let i = 0; i < n; i++) {
    r += data[i * 4];
    g += data[i * 4 + 1];
    b += data[i * 4 + 2];
  }
  const mean = [r / n, g / n, b / n];
  for (let y = Math.floor(low.height * 0.72); y < low.height; y++)
    for (
      let x = Math.floor(low.width * 0.22);
      x < Math.floor(low.width * 0.78);
      x++
    )
      data.set(mean, (y * low.width + x) * 4);
  return { width: low.width, height: low.height, data };
}

const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
/** Tensor CHW normalizado para la red. */
export function netInput(low: Img): Float32Array {
  const rgb = resample(low, 0, 0, low.width, low.height, INPUT, INPUT);
  const out = new Float32Array(3 * INPUT * INPUT);
  for (let i = 0; i < INPUT * INPUT; i++)
    for (let c = 0; c < 3; c++)
      out[c * INPUT * INPUT + i] = (rgb[i * 3 + c] / 255 - MEAN[c]) / STD[c];
  return out;
}

const GRID = 8;
const GRID_MASK: number[] = [];
for (let j = 0; j < GRID; j++)
  for (let i = 0; i < GRID; i++) {
    const dx = (i + 0.5) / GRID - 0.5;
    const dy = (j + 0.5) / GRID - 0.5;
    if (dx * dx + dy * dy <= 0.46 * 0.46) GRID_MASK.push(j * GRID + i);
  }
/** Número de valores del vector de color. */
export const LAB_LENGTH = GRID_MASK.length * 3;

function lab(r: number, g: number, b: number): [number, number, number] {
  const lin = (v: number) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const X = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047;
  const Y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B;
  const Z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [fx, fy, fz] = [f(X), f(Y), f(Z)];
  return [(116 * fy - 16) * 2.55, 500 * (fx - fy) + 128, 200 * (fy - fz) + 128];
}

/** Cuadrícula de color Lab 8×8 dentro del círculo, en bytes 0-255. */
export function labFeature(low: Img): Uint8Array {
  const rgb = resample(low, 0, 0, low.width, low.height, GRID, GRID);
  const out = new Uint8Array(LAB_LENGTH);
  GRID_MASK.forEach((p, k) => {
    const [l, a, b] = lab(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]);
    out[k * 3] = Math.min(255, Math.max(0, Math.round(l)));
    out[k * 3 + 1] = Math.min(255, Math.max(0, Math.round(a)));
    out[k * 3 + 2] = Math.min(255, Math.max(0, Math.round(b)));
  });
  return out;
}

/** Ventanas de zoom y desplazamiento que se prueban sobre cada referencia. */
export function refWindows(size: number) {
  const out: { x: number; y: number; size: number }[] = [];
  for (const z of [0.6, 0.7, 0.8, 0.9, 1]) {
    const s = size * z;
    const slack = size - s;
    for (const dy of [-1, 0, 1])
      for (const dx of [-1, 0, 1]) {
        if (z === 1 && (dx || dy)) continue;
        out.push({
          x: slack / 2 + (dx * slack) / 2,
          y: slack / 2 + (dy * slack) / 2,
          size: s,
        });
      }
  }
  return out;
}

/** Reduce capturas muy anchas para que la detección sea rápida. */
export function fit(img: Img, maxWidth = 1600): { img: Img; k: number } {
  if (img.width <= maxWidth) return { img, k: 1 };
  const k = maxWidth / img.width;
  const w = Math.round(img.width * k);
  const h = Math.round(img.height * k);
  const rgb = resample(img, 0, 0, img.width, img.height, w, h);
  return { img: toImg(rgb, w, h), k };
}

function px(img: Img, x: number, y: number) {
  const o = (y * img.width + x) * 4;
  return [img.data[o], img.data[o + 1], img.data[o + 2]];
}

/** Aliado: barra azul cian (por defecto) o verde (modo de color del juego). */
export const isAlly = (r: number, g: number, b: number) =>
  (r < 70 && g > 150 && g < 215 && b > 215) ||
  (r < 40 && g > 160 && g < 215 && b < 40);
export const isEnemy = (r: number, g: number, b: number) =>
  r > 190 && g < 90 && b > 40 && b < 125;
const isText = (r: number, g: number, b: number) =>
  r < 110 && g > 140 && g < 235 && b > 200;

interface Strip {
  x1: number;
  width: number;
  rows: { y: number; h: number }[];
}

/** Busca la barra de color de rol que hay a la izquierda de cada fila. */
function findStrip(
  img: Img,
  test: (r: number, g: number, b: number) => boolean,
): Strip | null {
  const { width: W, height: H } = img;
  const limit = Math.floor(W * 0.5);
  const col = new Int32Array(limit);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < limit; x++) {
      const [r, g, b] = px(img, x, y);
      if (test(r, g, b)) col[x]++;
    }
  let x = 0;
  for (let i = 1; i < limit; i++) if (col[i] > col[x]) x = i;
  if (col[x] < H * 0.1) return null;
  let x0 = x;
  let x1 = x;
  while (x0 > 0 && col[x0 - 1] >= col[x] * 0.45) x0--;
  while (x1 < limit - 1 && col[x1 + 1] >= col[x] * 0.45) x1++;
  const width = x1 - x0 + 1;
  if (width < W * 0.01 || width > W * 0.07) return null;
  // Solo los bordes de la barra: el icono blanco del rol no los toca.
  const edge = Math.max(1, Math.round(width * 0.15));
  const xs: number[] = [];
  for (let i = 0; i < edge; i++) xs.push(x0 + i, x1 - i);
  const pass: boolean[] = [];
  for (let y = 0; y < H; y++) {
    let n = 0;
    for (const xx of xs) {
      const [r, g, b] = px(img, xx, y);
      if (test(r, g, b)) n++;
    }
    pass.push(n >= xs.length * 0.6);
  }
  const runs: { y: number; h: number }[] = [];
  for (let y = 0; y < H; y++) {
    if (!pass[y]) continue;
    let e = y;
    while (e + 1 < H && pass[e + 1]) e++;
    runs.push({ y, h: e - y + 1 });
    y = e;
  }
  const expected = width * 2.4;
  const rows: { y: number; h: number }[] = [];
  for (const run of runs) {
    const n = Math.round(run.h / expected);
    if (n < 1 || run.h < expected * 0.7) continue;
    for (let i = 0; i < n; i++)
      rows.push({ y: run.y + (i * run.h) / n, h: run.h / n });
  }
  return rows.length ? { x1, width, rows: rows.slice(0, 6) } : null;
}

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

/** La fila propia es la más clara de su equipo. */
function findMine(img: Img, strip: Strip): number {
  if (strip.rows.length < 2) return -1;
  const lum = strip.rows.map((row) => {
    const x0 = Math.round(strip.x1 + 1 + row.h * 4.2);
    const x1 = Math.min(img.width, Math.round(x0 + row.h * 1.2));
    const values: number[] = [];
    for (
      let y = Math.round(row.y + row.h * 0.15);
      y < row.y + row.h * 0.85;
      y += 2
    )
      for (let x = x0; x < x1; x += 2) {
        const [r, g, b] = px(img, x, Math.min(img.height - 1, y));
        values.push(0.3 * r + 0.59 * g + 0.11 * b);
      }
    return median(values);
  });
  const top = lum.indexOf(Math.max(...lum));
  const others = lum.filter((_, i) => i !== top);
  return lum[top] > Math.max(...others) * 1.12 ? top : -1;
}

/**
 * Clasifica un icono blanco de rol (escudo, balas o cruz) dentro de un
 * rectángulo. Devuelve "" si no hay un icono legible.
 */
function classifyIcon(
  img: Img,
  xa: number,
  xb: number,
  ya: number,
  yb: number,
): RoleName | "" {
  const x0 = Math.max(0, Math.round(xa));
  const x1 = Math.min(img.width - 1, Math.round(xb));
  const y0 = Math.max(0, Math.round(ya));
  const y1 = Math.min(img.height - 1, Math.round(yb));
  if (x1 - x0 < 6 || y1 - y0 < 6) return "";
  const white = (x: number, y: number) => {
    const [r, g, b] = px(img, x, y);
    return r > 195 && g > 195 && b > 195;
  };
  const colCount: number[] = [];
  for (let x = x0; x <= x1; x++) {
    let n = 0;
    for (let y = y0; y <= y1; y++) if (white(x, y)) n++;
    colCount.push(n);
  }
  const lit = colCount.map((n) => n >= 2);
  const first = lit.indexOf(true);
  const last = lit.lastIndexOf(true);
  if (first < 0 || last - first < 4) return "";
  let groups = 0;
  for (let i = first; i <= last; i++)
    if (lit[i] && (i === first || !lit[i - 1])) groups++;
  if (groups >= 3) return "damage";
  const rowsWhite: number[] = [];
  for (let y = y0; y <= y1; y++) {
    let n = 0;
    for (let x = x0; x <= x1; x++) if (white(x, y)) n++;
    rowsWhite.push(n);
  }
  const used = rowsWhite.map((n) => n > 0);
  const top = used.indexOf(true);
  const bottom = used.lastIndexOf(true);
  if (top < 0 || bottom - top < 4) return "";
  const at = (t: number) => rowsWhite[Math.round(top + (bottom - top) * t)];
  const width = Math.max(...rowsWhite);
  // Cruz: estrecha arriba y abajo. Escudo: ancho arriba y punta abajo.
  return at(0.1) < width * 0.6 && at(0.9) < width * 0.6 ? "support" : "tank";
}

function readRole(
  img: Img,
  strip: Strip,
  row: { y: number; h: number },
): RoleName | "" {
  return classifyIcon(
    img,
    strip.x1 - strip.width + 1,
    strip.x1,
    row.y + row.h * 0.12,
    row.y + row.h * 0.88,
  );
}

function tableBoxes(strip: Strip): Box[] {
  return strip.rows.map((row) => {
    const inset = row.h * 0.04;
    return {
      x: strip.x1 + 1 + inset,
      y: row.y + inset,
      size: row.h - inset * 2,
    };
  });
}

interface Lineup {
  boxes: Box[];
  roles: (RoleName | "")[];
}

/**
 * Busca los nombres en azul de la selección de héroe. Los nombres están
 * a la misma distancia, así que un nombre que no se lea se deduce.
 */
function findLineup(img: Img): Lineup | null {
  const { width: W, height: H } = img;
  const y0 = Math.floor(H * 0.5);
  const rows = new Int32Array(H);
  for (let y = y0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [r, g, b] = px(img, x, y);
      if (isText(r, g, b)) rows[y]++;
    }
  const bands: [number, number][] = [];
  for (let y = y0; y < H; y++) {
    if (rows[y] <= 4) continue;
    const last = bands[bands.length - 1];
    if (last && y - last[1] <= 3) last[1] = y;
    else bands.push([y, y]);
  }
  for (const [a, z] of bands.reverse()) {
    const th = z - a + 1;
    if (th < 8 || th > H * 0.1) continue;
    const cols = new Int32Array(W);
    for (let y = a; y <= z; y++)
      for (let x = 0; x < W; x++) {
        const [r, g, b] = px(img, x, y);
        if (isText(r, g, b)) cols[x]++;
      }
    const clusters: [number, number][] = [];
    for (let x = 0; x < W; x++) {
      if (!cols[x]) continue;
      const last = clusters[clusters.length - 1];
      if (last && x - last[1] <= W * 0.05) last[1] = x;
      else clusters.push([x, x]);
    }
    const centers = clusters
      .filter(([l, r]) => r - l >= W * 0.012 && r - l <= W * 0.14)
      .map(([l, r]) => (l + r) / 2);
    if (centers.length < 2) continue;
    const gaps = centers.slice(1).map((c, i) => c - centers[i]);
    const unit = Math.min(...gaps);
    if (unit < W * 0.06) continue;
    const steps = gaps.map((d) => Math.max(1, Math.round(d / unit)));
    const pitch = median(gaps.map((d, i) => d / steps[i]));
    const index = [0];
    steps.forEach((s, i) => index.push(index[i] + s));
    const count = index[index.length - 1] + 1;
    if (count > 6) continue;
    const start = median(centers.map((c, i) => c - index[i] * pitch));
    const size = pitch * 0.31;
    const boxes: Box[] = [];
    const roles: (RoleName | "")[] = [];
    for (let i = 0; i < count; i++) {
      const cx = start + i * pitch;
      boxes.push({ x: cx - size / 2, y: a - pitch * 0.37 - size / 2, size });
      roles.push("");
    }
    return { boxes, roles };
  }
  return null;
}

const isRed = (r: number, g: number, b: number) =>
  r > 200 && g < 110 && b < 130;
const isBlue = (r: number, g: number, b: number) =>
  r < 110 && g > 90 && g < 215 && b > 200;

export interface Header {
  side: "" | "Ataque" | "Defensa";
  /** Zona bajo la etiqueta donde el juego escribe el nombre del mapa. */
  map: { x: number; y: number; w: number; h: number };
  /** Zona de varias líneas: no se encontró la etiqueta de lado. */
  block?: boolean;
}

/** Lee la etiqueta ATAQUE (rojo) o DEFENSA (azul) de la esquina superior. */
export function findHeader(img: Img): Header | null {
  const { width: W, height: H } = img;
  const xe = Math.floor(W * 0.45);
  const ye = Math.floor(H * 0.4);
  const best = { side: "" as "" | "Ataque" | "Defensa", n: 0 };
  let box = { x0: W, x1: 0, y0: H, y1: 0 };
  for (const [side, test] of [
    ["Ataque", isRed],
    ["Defensa", isBlue],
  ] as const) {
    const cols = new Int32Array(xe);
    const rows = new Int32Array(ye);
    let n = 0;
    for (let y = 0; y < ye; y++)
      for (let x = 0; x < xe; x++) {
        const [r, g, b] = px(img, x, y);
        if (test(r, g, b)) {
          cols[x]++;
          rows[y]++;
          n++;
        }
      }
    if (n <= best.n) continue;
    const xs = [...cols.keys()].filter((x) => cols[x] >= 2);
    const ys = [...rows.keys()].filter((y) => rows[y] >= 3);
    if (!xs.length || !ys.length) continue;
    best.side = side;
    best.n = n;
    box = {
      x0: xs[0],
      x1: xs[xs.length - 1],
      y0: ys[0],
      y1: ys[ys.length - 1],
    };
  }
  const w = box.x1 - box.x0 + 1;
  const h = box.y1 - box.y0 + 1;
  if (!best.side || best.n < W * H * 0.0008 || h < H * 0.025 || w < W * 0.04)
    return null;
  const y = box.y1 + 1;
  return {
    side: best.side,
    map: {
      x: Math.max(0, box.x0 - W * 0.012),
      y,
      w: Math.min(W - box.x0, Math.max(w * 3, W * 0.26)),
      h: h * 0.85,
    },
  };
}

/**
 * Deja solo el texto blanco de una zona, en negro sobre blanco y ampliado,
 * para pasarlo al lector de texto.
 */
export function textImage(
  img: Img,
  rect: { x: number; y: number; w: number; h: number },
  scale = 4,
  colored = false,
): Img {
  const w = Math.max(1, Math.round(rect.w));
  const h = Math.max(1, Math.round(rect.h));
  const mask = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = Math.min(img.width - 1, Math.round(rect.x) + i);
      const y = Math.min(img.height - 1, Math.round(rect.y) + j);
      const [r, g, b] = px(img, x, y);
      const lum = 0.3 * r + 0.59 * g + 0.11 * b;
      const text =
        (lum > 185 && Math.max(r, g, b) - Math.min(r, g, b) < 80) ||
        (colored && (isRed(r, g, b) || isBlue(r, g, b)));
      mask.set(
        [text ? 0 : 255, text ? 0 : 255, text ? 0 : 255, 255],
        (j * w + i) * 4,
      );
    }
  const small: Img = { width: w, height: h, data: mask };
  return toImg(
    resample(small, 0, 0, w, h, w * scale, h * scale),
    w * scale,
    h * scale,
  );
}

export function locate(source: Img): Layout {
  const { img, k } = fit(source);
  const a = findStrip(img, isAlly);
  const e = findStrip(img, isEnemy);
  if (a || e) {
    const groups: Group[] = [];
    for (const [team, strip] of [
      ["allies", a],
      ["enemies", e],
    ] as const)
      if (strip)
        groups.push({
          team,
          kind: "tabla",
          boxes: tableBoxes(strip),
          roles: strip.rows.map((row) => readRole(img, strip, row)),
        });
    return {
      layout: "tabla",
      groups,
      mine: a ? findMine(img, a) : -1,
      scale: k,
      img,
      // En la tabla, el modo y el mapa están arriba a la derecha.
      header: {
        side: "",
        map: {
          x: img.width * 0.62,
          y: 0,
          w: img.width * 0.38,
          h: img.height * 0.075,
        },
      },
    };
  }
  const lineup = findLineup(img);
  if (lineup)
    return {
      layout: "seleccion",
      groups: [{ team: "allies", kind: "seleccion", ...lineup }],
      mine: 0,
      scale: k,
      img,
      header: findHeader(img) ?? {
        side: "",
        // Sin etiqueta de lado, el nombre puede estar en cualquier línea del bloque.
        map: {
          x: img.width * 0.02,
          y: img.height * 0.03,
          w: img.width * 0.43,
          h: img.height * 0.3,
        },
        block: true,
      },
    };
  return {
    layout: "ninguno",
    groups: [],
    mine: -1,
    scale: k,
    img,
    header: null,
  };
}
