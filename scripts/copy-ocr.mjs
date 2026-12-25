// Copies the screenshot reader into public/, so the app never loads it from another site.
import { cp, mkdir, rm } from "node:fs/promises";

const from = (path) => new URL(`../node_modules/${path}`, import.meta.url);
const to = (path) => new URL(`../public/ocr/${path}`, import.meta.url);

await rm(to(""), { recursive: true, force: true });
await mkdir(to(""), { recursive: true });
await Promise.all([
  cp(from("tesseract.js/dist/worker.min.js"), to("worker.min.js")),
  cp(from("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"), to("eng.traineddata.gz")),
  // The browser picks one of these, depending on what its processor supports.
  ...["", "-simd", "-relaxedsimd"].map((kind) =>
    cp(from(`tesseract.js-core/tesseract-core${kind}-lstm.wasm.js`), to(`tesseract-core${kind}-lstm.wasm.js`)),
  ),
]);
