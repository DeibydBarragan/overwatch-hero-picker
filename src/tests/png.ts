import { inflateSync } from "node:zlib";
import { readFileSync } from "node:fs";
import type { Img } from "../engine/vision.ts";

/** Decodificador PNG mínimo para pruebas (8 bits, sin entrelazado). */
export function decodePng(file: string): Img {
  const buf = readFileSync(file);
  let pos = 8;
  let width = 0;
  let height = 0;
  let depth = 8;
  let type = 6;
  let palette: Uint8Array = new Uint8Array(0);
  let trns: Uint8Array = new Uint8Array(0);
  const parts: Buffer[] = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const kind = buf.toString("ascii", pos + 4, pos + 8);
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (kind === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      depth = body[8];
      type = body[9];
      if (body[12] !== 0) throw Error("PNG entrelazado no soportado");
    } else if (kind === "PLTE") palette = new Uint8Array(body);
    else if (kind === "tRNS") trns = new Uint8Array(body);
    else if (kind === "IDAT") parts.push(Buffer.from(body));
    else if (kind === "IEND") break;
    pos += 12 + len;
  }
  if (depth !== 8) throw Error("Solo PNG de 8 bits");
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type as 0 | 2 | 3 | 4 | 6];
  if (!channels) throw Error("Tipo de PNG no soportado");
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const rows = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? rows[y * stride + x - channels] : 0;
      const up = y ? rows[(y - 1) * stride + x] : 0;
      const upLeft =
        y && x >= channels ? rows[(y - 1) * stride + x - channels] : 0;
      let v = raw[src + x];
      if (filter === 1) v += left;
      else if (filter === 2) v += up;
      else if (filter === 3) v += (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        v += pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      }
      rows[y * stride + x] = v & 255;
    }
  }
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const s = i * channels;
    let r: number,
      g: number,
      b: number,
      a = 255;
    if (type === 6)
      [r, g, b, a] = [rows[s], rows[s + 1], rows[s + 2], rows[s + 3]];
    else if (type === 2) [r, g, b] = [rows[s], rows[s + 1], rows[s + 2]];
    else if (type === 0) r = g = b = rows[s];
    else if (type === 4) {
      r = g = b = rows[s];
      a = rows[s + 1];
    } else {
      const k = rows[s];
      [r, g, b] = [palette[k * 3], palette[k * 3 + 1], palette[k * 3 + 2]];
      a = k < trns.length ? trns[k] : 255;
    }
    data.set([r, g, b, a], i * 4);
  }
  return { width, height, data };
}
