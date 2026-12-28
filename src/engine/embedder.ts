import type { Embedder } from "./recognize.ts";

type Ort = typeof import("onnxruntime-web");

/**
 * Crea el extractor de rasgos a partir de onnxruntime-web.
 * `model` es la ruta o los bytes de `public/models/embed.onnx`
 * (MobileNetV2 sin la capa de clasificación).
 */
export async function createEmbedder(
  ort: Ort,
  model: string | Uint8Array,
): Promise<Embedder> {
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(model as string, {
    executionProviders: ["wasm"],
  });
  return async (input) => {
    const side = Math.sqrt(input.length / 3);
    const out = await session.run({
      input: new ort.Tensor("float32", input, [1, 3, side, side]),
    });
    return Float32Array.from(out.embedding.data as Float32Array);
  };
}
