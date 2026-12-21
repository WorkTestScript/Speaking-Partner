/// <reference lib="webworker" />
import { initASRModule, OfflineRecognizer } from '@sherpaw/asr';
import { loadVirtualData } from '@sherpaw/preloader';

const base = 'https://huggingface.co/csukuangfj2/sherpa-onnx-x-asr-zipformer-transducer-zh-en-punct-int8-2026-06-03/resolve/main/';
const files = {
  'encoder.onnx': 'encoder-epoch-99-avg-1.int8.onnx',
  'decoder.onnx': 'decoder-epoch-99-avg-1.onnx',
  'joiner.onnx': 'joiner-epoch-99-avg-1.int8.onnx',
  'tokens.txt': 'tokens.txt',
};
let engine: Promise<OfflineRecognizer> | undefined;

async function loadFile(name: string): Promise<ArrayBuffer> {
  const url = base + name;
  let cache: Cache | undefined;
  try { cache = await caches.open('speaking-partner-asr-offline-v1'); } catch { /* Storage unavailable. */ }
  const cached = await cache?.match(url).catch(() => undefined);
  if (cached) return cached.arrayBuffer();
  const response = await fetch(url);
  if (!response.ok) throw new Error('Offline speech model download failed.');
  const data = await response.arrayBuffer();
  if (cache) {
    try { await cache.put(url, new Response(data)); } catch { /* Storage full. */ }
  }
  return data;
}

async function initialize() {
  postMessage({ type: 'progress', text: 'Loading additional speech model…' });
  const [module, entries] = await Promise.all([
    initASRModule(),
    Promise.all(Object.entries(files).map(async ([local, remote]) => [local, await loadFile(remote)] as const)),
  ]);
  loadVirtualData({ module, virtualData: Object.fromEntries(entries) });
  return new OfflineRecognizer({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      transducer: { encoder: './encoder.onnx', decoder: './decoder.onnx', joiner: './joiner.onnx' },
      tokens: './tokens.txt', numThreads: 1, debug: 0,
    },
    decodingMethod: 'greedy_search',
  }, module);
}

addEventListener('message', async ({ data }) => {
  if (data.type !== 'refine') return;
  try {
    engine ??= initialize();
    const recognizer = await engine;
    const stream = recognizer.createStream();
    try {
      stream.acceptWaveform(16000, data.samples);
      recognizer.decode(stream);
      postMessage({ type: 'result', source: data.text, text: recognizer.getResult(stream).text || '' });
    } finally { stream.free(); }
  } catch {
    engine = undefined;
    postMessage({ type: 'unavailable' });
  }
});
