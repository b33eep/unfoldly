// Records a spoken question and stops by itself when it gets quiet.
const SAMPLE_RATE = 16000;
const QUIET_AFTER_MS = 1800;
const GIVE_UP_AFTER_MS = 8000;
const LONGEST_MS = 60000;
const LOUD = 0.018;
const CHECK_EVERY_MS = 60;

async function toPcm(blob) {
  const context = new AudioContext();
  const recorded = await context.decodeAudioData(await blob.arrayBuffer()).finally(() => context.close());
  const offline = new OfflineAudioContext(1, Math.ceil(recorded.duration * SAMPLE_RATE), SAMPLE_RATE);
  const source = new AudioBufferSourceNode(offline, { buffer: recorded });
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  return Int16Array.from(samples, (value) => Math.max(-1, Math.min(1, value)) * 32767);
}

const closeMicrophone = (stream) => stream.getTracks().forEach((track) => track.stop());

/** The browser may ask the reader first, and the reader may leave that question open for as long as they like. */
async function openMicrophone(signal) {
  const opening = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  opening.then((stream) => { if (signal.aborted) closeMicrophone(stream); }, () => {});
  const calledOff = new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
  return Promise.race([opening, calledOff]);
}

/**
 * Starts recording. `result` resolves to `{ samples }`, or to `{ silent: true }` when nobody spoke.
 * Both the start and the result reject when `signal` aborts.
 */
export async function startRecording(onLevel, signal) {
  const stream = await openMicrophone(signal);
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  const levels = new Float32Array(analyser.fftSize);
  context.createMediaStreamSource(stream).connect(analyser);

  const recorder = new MediaRecorder(stream);
  const chunks = [];
  recorder.ondataavailable = ({ data }) => chunks.push(data);
  const began = performance.now();
  let lastLoud = null;
  const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };

  const watch = setInterval(() => {
    analyser.getFloatTimeDomainData(levels);
    const level = Math.sqrt(levels.reduce((sum, value) => sum + value * value, 0) / levels.length);
    const now = performance.now();
    onLevel(Math.min(1, level * 9));
    if (level > LOUD) lastLoud = now;
    const isQuiet = lastLoud ? now - lastLoud > QUIET_AFTER_MS : now - began > GIVE_UP_AFTER_MS;
    if (isQuiet || now - began > LONGEST_MS) stop();
  }, CHECK_EVERY_MS);

  const result = new Promise((resolve, reject) => {
    recorder.onstop = () => {
      clearInterval(watch);
      closeMicrophone(stream);
      context.close();
      if (signal.aborted) reject(signal.reason);
      else if (!lastLoud) resolve({ silent: true });
      else toPcm(new Blob(chunks, { type: recorder.mimeType })).then((samples) => resolve({ samples }), reject);
    };
  });
  signal.addEventListener("abort", stop, { once: true });
  recorder.start();
  return { stop, result };
}
