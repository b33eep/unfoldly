// Nimmt eine gesprochene Frage auf und hört von selbst auf, wenn es still wird.
const SAMPLE_RATE = 16000;
const QUIET_AFTER_MS = 1800;
const GIVE_UP_AFTER_MS = 8000;
const LONGEST_MS = 60000;
const LOUD = 0.018;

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

/** Startet die Aufnahme. `result` liefert die Tonwerte, null bei Stille und undefined nach einem Abbruch. */
export async function startRecording(onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const context = new AudioContext(), analyser = context.createAnalyser(), levels = new Float32Array(1024), chunks = [];
  analyser.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(analyser);
  const recorder = new MediaRecorder(stream);
  recorder.ondataavailable = ({ data }) => chunks.push(data);
  const began = performance.now();
  let lastLoud = null, cancelled = false;
  const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
  const watch = setInterval(() => {
    analyser.getFloatTimeDomainData(levels);
    const level = Math.sqrt(levels.reduce((sum, value) => sum + value * value, 0) / levels.length), now = performance.now();
    onLevel(Math.min(1, level * 9));
    if (level > LOUD) lastLoud = now;
    if (lastLoud ? now - lastLoud > QUIET_AFTER_MS : now - began > GIVE_UP_AFTER_MS) stop();
    if (now - began > LONGEST_MS) stop();
  }, 60);
  const result = new Promise((resolve, reject) => {
    recorder.onstop = () => {
      clearInterval(watch);
      stream.getTracks().forEach((track) => track.stop());
      context.close();
      if (cancelled) { resolve(undefined); return; }
      if (!lastLoud) { resolve(null); return; }
      toPcm(new Blob(chunks, { type: recorder.mimeType })).then(resolve, reject);
    };
  });
  recorder.start();
  return { stop, cancel: () => { cancelled = true; stop(); }, result };
}
