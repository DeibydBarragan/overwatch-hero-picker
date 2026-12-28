// Genera public/models/refs.json y refs.bin a partir de public/heroes/*.png.
// Ejecutar con `npm run build:refs` cuando cambien los retratos o la lista de héroes.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as ort from "onnxruntime-web";
import { decodePng } from "../src/tests/png.ts";
import { buildRefs } from "../src/engine/recognize.ts";
import { createEmbedder } from "../src/engine/embedder.ts";

const root = join(import.meta.dirname, "..");
const images = {};
for (const f of readdirSync(join(root, "public/heroes")))
  if (f.endsWith(".png"))
    images[f.slice(0, -4)] = decodePng(join(root, "public/heroes", f));
const embed = await createEmbedder(
  ort,
  new Uint8Array(readFileSync(join(root, "public/models/embed.onnx"))),
);
const t = Date.now();
const { meta, bin } = await buildRefs(images, embed);
writeFileSync(join(root, "public/models/refs.json"), JSON.stringify(meta));
writeFileSync(join(root, "public/models/refs.bin"), bin);
console.log(
  meta.ids.length +
    " héroes, " +
    meta.variants +
    " variantes, " +
    (bin.length / 1e6).toFixed(1) +
    " MB, " +
    ((Date.now() - t) / 1000).toFixed(0) +
    " s",
);
