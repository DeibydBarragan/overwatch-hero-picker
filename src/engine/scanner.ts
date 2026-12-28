import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { byId } from "../data";
import { createEmbedder } from "./embedder.ts";
import {
  parseRefs,
  recognize,
  type Embedder,
  type RefData,
  type RefMeta,
  type Scan,
} from "./recognize.ts";
import type { Img } from "./vision.ts";

/** Todo se calcula en el navegador: la captura no sale del equipo. */
interface Engine {
  refs: RefData;
  embed: Embedder;
}
let engine: Promise<Engine> | null = null;

function load(): Promise<Engine> {
  engine ??= (async () => {
    const [ort, meta, bin, model] = await Promise.all([
      import("onnxruntime-web/wasm"),
      fetch("/models/refs.json").then((r) => r.json() as Promise<RefMeta>),
      fetch("/models/refs.bin").then((r) => r.arrayBuffer()),
      fetch("/models/embed.onnx").then((r) => r.arrayBuffer()),
    ]);
    ort.env.wasm.wasmPaths = { wasm: wasmUrl };
    const embed = await createEmbedder(ort, new Uint8Array(model));
    return { refs: parseRefs(meta, new Uint8Array(bin)), embed };
  })().catch((error) => {
    engine = null;
    throw error;
  });
  return engine;
}

async function pixels(file: Blob): Promise<Img> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("El navegador no permite leer imágenes");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/** Lee una captura y devuelve los héroes que reconoce. */
export async function scanImage(file: Blob): Promise<Scan> {
  const [img, { refs, embed }] = await Promise.all([pixels(file), load()]);
  return recognize(img, refs, embed, (id) => byId[id]?.role);
}
