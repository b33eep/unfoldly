// Turns speech into text with Parakeet by NVIDIA, on this machine.
// The first use downloads the model, about 670 MB.
import { createHash, randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, mkdir, rename, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { cacheFolder } from "../cache-folder.js";

const MODEL = "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/1b9656b62082e659d631466eedad15e7fa75b2e0";
const FILES = {
  "encoder.int8.onnx": "75746d7d8c3c386eb12e4a853f97bc821c577f2635aba078777ed3466c5dfd2f",
  "decoder.int8.onnx": "0222a86147299d4dee90edf95b6d13827edb42ad8b7c9cf0b2582f030937c0b5",
  "joiner.int8.onnx": "cbd02f3696e9944970111fb439d9c3fd365a80374565f13f2b9c7007d253fc98",
  "tokens.txt": "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d",
};
export const SAMPLE_RATE = 16000;

const exists = (path) => access(path).then(() => true, () => false);

async function fetchFile(folder, name, sha256) {
  const target = join(folder, name);
  if (await exists(target)) return;
  // Two downloads of the same file can overlap, so each writes to its own.
  const partial = `${target}.${randomUUID()}.partial`;
  const response = await fetch(`${MODEL}/${name}`);
  if (!response.ok) throw new Error(`The hearing model could not be downloaded: ${response.status}`);
  const hash = createHash("sha256");
  const watch = new Transform({ transform(chunk, _, done) { hash.update(chunk); done(null, chunk); } });
  try {
    await pipeline(Readable.fromWeb(response.body), watch, createWriteStream(partial));
    if (hash.digest("hex") !== sha256) throw new Error(`${name} does not match its checksum.`);
    await rename(partial, target);
  } finally {
    await rm(partial, { force: true });
  }
}

async function loadRecognizer() {
  const folder = join(cacheFolder(), "parakeet-v3-int8");
  await mkdir(folder, { recursive: true });
  await Promise.all(Object.entries(FILES).map(([name, sha256]) => fetchFile(folder, name, sha256)));
  // The library brings native code. It is loaded only when somebody really speaks.
  const { OfflineRecognizer } = createRequire(import.meta.url)("sherpa-onnx-node");
  return new OfflineRecognizer({
    featConfig: { sampleRate: SAMPLE_RATE, featureDim: 80 },
    modelConfig: {
      transducer: { encoder: join(folder, "encoder.int8.onnx"), decoder: join(folder, "decoder.int8.onnx"), joiner: join(folder, "joiner.int8.onnx") },
      tokens: join(folder, "tokens.txt"), modelType: "nemo_transducer", numThreads: 4, provider: "cpu", debug: 0,
    },
  });
}

let recognizer;
/** Loads the model once and keeps it while the lesson is open. */
export function prepareHearing() {
  recognizer ??= loadRecognizer();
  // After a failure, for example without internet, the next attempt starts over.
  recognizer.catch(() => { recognizer = undefined; });
  return recognizer;
}

/** `pcm` holds 16-bit values, one channel, 16,000 per second. */
export async function hear(pcm) {
  const ready = await prepareHearing();
  const samples = Float32Array.from({ length: Math.floor(pcm.length / 2) }, (_, i) => pcm.readInt16LE(i * 2) / 32768);
  const stream = ready.createStream();
  stream.acceptWaveform({ sampleRate: SAMPLE_RATE, samples });
  ready.decode(stream);
  return ready.getResult(stream).text.trim();
}
