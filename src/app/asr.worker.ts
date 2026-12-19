/// <reference lib="webworker" />
import {
  createOnlineRecognizer,
  initASRModule,
  OnlineRecognizer,
  OnlineStream,
} from '@sherpaw/asr';
import { DataMetadata, loadData } from '@sherpaw/preloader';

const base =
  'https://huggingface.co/moeru-ai/sherpaw-x-asr-zh-en-480ms-int8/resolve/d9ab70a45493b97ae76e08574fcbc5ad0c5d0039/install/bin/wasm/';
let recognizer: OnlineRecognizer | undefined;
let stream: OnlineStream | undefined;
let lines: string[] = [];
async function modelData(): Promise<ArrayBuffer> {
  const url = base + 'preload.data';
  let cache: Cache | undefined;
  try {
    cache = await caches.open('speaking-partner-asr-v1');
  } catch {
    /* Cache storage may be unavailable. */
  }
  const cached = await cache?.match(url);
  if (cached) {
    postMessage({ type: 'progress', text: 'Loading cached speech model…' });
    return cached.arrayBuffer();
  }
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error('Speech model download failed.');
  const reader = response.body.getReader();
  const total = 169227953;
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (offset + value.length > total) throw new Error('Unexpected model size.');
    bytes.set(value, offset);
    offset += value.length;
    postMessage({
      type: 'progress',
      text: 'Downloading speech model ' + Math.round((offset / total) * 100) + '%',
    });
  }
  if (offset !== total) throw new Error('Incomplete speech model.');
  if (cache) {
    try {
      await cache.put(url, new Response(bytes.buffer));
    } catch {
      /* Continue without caching if storage is full. */
    }
  }
  return bytes.buffer;
}
async function init() {
  if (!recognizer) {
    const [module, metadataResponse, data] = await Promise.all([
      initASRModule().catch(() => {
        throw new Error('The local speech engine could not load. Reload the page and try again.');
      }),
      fetch(base + 'preload.js.metadata').catch(() => {
        throw new Error('Could not reach the speech model host. Check your connection and try again.');
      }),
      modelData().catch(() => {
        throw new Error('Could not download or read the speech model. Check your connection and available browser storage, then retry.');
      }),
    ]);
    if (!metadataResponse.ok) throw new Error('Speech model metadata is unavailable. Please try again.');
    try {
      const metadata = (await metadataResponse.json()) as DataMetadata;
      loadData({ module, metadata, data });
      recognizer = createOnlineRecognizer(module, {
      modelConfig: {
        transducer: {
          encoder: './encoder.onnx',
          decoder: './decoder.onnx',
          joiner: './joiner.onnx',
        },
        tokens: './tokens.txt',
        numThreads: 1,
        debug: 0,
        modelType: 'zipformer2',
      },
      featConfig: { sampleRate: 16000, featureDim: 80 },
      enableEndpoint: 1,
      });
    } catch {
      throw new Error('The speech model could not initialize in this browser. Reload the page and try again.');
    }
  }
  stream?.free();
  stream = recognizer.createStream();
  lines = [];
  postMessage({ type: 'ready' });
}
addEventListener('message', async ({ data }) => {
  try {
    if (data.type === 'init') await init();
    if (data.type === 'samples' && recognizer && stream) {
      stream.acceptWaveform(16000, data.samples);
      while (recognizer.isReady(stream)) recognizer.decode(stream);
      const text: string = recognizer.getResult(stream).text || '';
      postMessage({ type: 'text', text: [...lines, text].filter(Boolean).join(' ') });
      if (recognizer.isEndpoint(stream)) {
        if (text) lines.push(text);
        recognizer.reset(stream);
      }
    }
    if (data.type === 'stop' && stream) {
      stream.free();
      stream = undefined;
    }
  } catch (error) {
    postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'Speech recognition failed. Please try again.',
    });
  }
});
