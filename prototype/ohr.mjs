// Macht aus gesprochenem Deutsch Text. Läuft mit Parakeet von NVIDIA auf dem eigenen Rechner.
// Beim ersten Mal lädt es das Modell, rund 670 MB.
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, mkdir, rename, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const MODEL = "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/1b9656b62082e659d631466eedad15e7fa75b2e0";
const FOLDER = join(homedir(), ".cache", "themen-einfuehrung", "parakeet-v3-int8");
const FILES = {
  "encoder.int8.onnx": "75746d7d8c3c386eb12e4a853f97bc821c577f2635aba078777ed3466c5dfd2f",
  "decoder.int8.onnx": "0222a86147299d4dee90edf95b6d13827edb42ad8b7c9cf0b2582f030937c0b5",
  "joiner.int8.onnx": "cbd02f3696e9944970111fb439d9c3fd365a80374565f13f2b9c7007d253fc98",
  "tokens.txt": null,
};
export const SAMPLE_RATE = 16000;

const exists = (path) => access(path).then(() => true, () => false);

async function fetchFile(name, expected) {
  const target = join(FOLDER, name), partial = `${target}.teil`;
  if (await exists(target)) return;
  const response = await fetch(`${MODEL}/${name}`);
  if (!response.ok) throw new Error(`Das Hörmodell liess sich nicht laden: ${response.status}`);
  const hash = createHash("sha256");
  const watch = new Transform({ transform(chunk, _, done) { hash.update(chunk); done(null, chunk); } });
  await pipeline(Readable.fromWeb(response.body), watch, createWriteStream(partial));
  if (expected && hash.digest("hex") !== expected) { await rm(partial); throw new Error(`${name} stimmt nicht mit der Prüfsumme überein.`); }
  await rename(partial, target);
}

let ready;
/** Lädt das Modell einmal und behält es, solange die Lektion offen ist. */
export function prepareEar() {
  ready ??= (async () => {
    await mkdir(FOLDER, { recursive: true });
    await Promise.all(Object.entries(FILES).map(([name, expected]) => fetchFile(name, expected)));
    const { OfflineRecognizer } = createRequire(import.meta.url)("sherpa-onnx-node");
    return new OfflineRecognizer({
      featConfig: { sampleRate: SAMPLE_RATE, featureDim: 80 },
      modelConfig: {
        transducer: { encoder: join(FOLDER, "encoder.int8.onnx"), decoder: join(FOLDER, "decoder.int8.onnx"), joiner: join(FOLDER, "joiner.int8.onnx") },
        tokens: join(FOLDER, "tokens.txt"), modelType: "nemo_transducer", numThreads: 4, provider: "cpu", debug: 0,
      },
    });
  })();
  // Nach einem Fehler, etwa ohne Internet, soll der nächste Versuch neu beginnen.
  ready.catch(() => { ready = undefined; });
  return ready;
}

/** `pcm` sind 16-Bit-Werte, eine Spur, 16'000 pro Sekunde. */
export async function listen(pcm) {
  const recognizer = await prepareEar();
  const samples = new Float32Array(Math.floor(pcm.length / 2));
  for (let i = 0; i < samples.length; i++) samples[i] = pcm.readInt16LE(i * 2) / 32768;
  const stream = recognizer.createStream();
  stream.acceptWaveform({ sampleRate: SAMPLE_RATE, samples });
  recognizer.decode(stream);
  return recognizer.getResult(stream).text.trim();
}
