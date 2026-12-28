import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { byId } from "../data";
import { createEmbedder } from "./embedder.ts";
import {
  parseRefs,
  recognize,
  type Embedder,
  type Progress,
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

type Worker = Awaited<
  ReturnType<(typeof import("tesseract.js"))["createWorker"]>
>;
let ocr: Promise<Worker> | null = null;

/** Lector de texto local. Los archivos están en `public/ocr`. */
function reader(): Promise<Worker> {
  ocr ??= import("tesseract.js")
    .then(({ createWorker }) =>
      createWorker("eng", 1, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr/tesseract-core-simd-lstm.wasm.js",
        langPath: "/ocr",
        gzip: true,
      }),
    )
    .then(async (worker) => {
      // Una sola línea de texto.
      await worker.setParameters({ tessedit_pageseg_mode: "7" as never });
      return worker;
    })
    .catch((error) => {
      ocr = null;
      throw error;
    });
  return ocr;
}

async function readText(image: Img, multiline: boolean): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  canvas
    .getContext("2d")
    ?.putImageData(
      new ImageData(
        new Uint8ClampedArray(image.data),
        image.width,
        image.height,
      ),
      0,
      0,
    );
  try {
    const worker = await reader();
    await worker.setParameters({
      tessedit_pageseg_mode: (multiline ? "6" : "7") as never,
    });
    return (await worker.recognize(canvas)).data.text;
  } catch {
    // Sin lector no se lee el mapa, pero los héroes siguen funcionando.
    return "";
  }
}

/** Lee una captura y devuelve los héroes que reconoce. */
export async function scanImage(
  file: Blob,
  onProgress?: (progress: Progress) => void,
): Promise<Scan> {
  // La primera vez hay que descargar el modelo.
  if (!engine)
    onProgress?.({ stage: "cargando", allies: [0, 0], enemies: [0, 0] });
  const [img, { refs, embed }] = await Promise.all([pixels(file), load()]);
  return recognize(
    img,
    refs,
    embed,
    (id) => byId[id]?.role,
    readText,
    onProgress,
  );
}
