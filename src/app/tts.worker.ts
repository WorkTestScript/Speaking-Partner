/// <reference lib="webworker" />
import { KokoroTTS, type GenerateOptions } from 'kokoro-js';
import { shiftPitch } from './pitch-shift';

const modelId = 'onnx-community/Kokoro-82M-v1.0-ONNX';
let model: Promise<KokoroTTS> | undefined;
let device: 'webgpu' | 'wasm' = 'wasm';
let triedGpu = false;

function loadModel(target: 'webgpu' | 'wasm') {
  device = target;
  return KokoroTTS.from_pretrained(modelId, {
    dtype: target === 'webgpu' ? 'fp32' : 'q8',
    device: target,
    progress_callback: (p) => {
      if (p.status === 'progress') {
        postMessage({ type: 'progress', text: 'Loading ' + target + ' voice model ' + Math.round(p.progress) + '%' });
      }
    },
  });
}

async function getModel() {
  if (!model) {
    const gpu = (navigator as unknown as {
      gpu?: { requestAdapter(): Promise<unknown | null> };
    }).gpu;
    let adapter: unknown = null;
    if (gpu && !triedGpu) {
      try {
        adapter = await Promise.race([
          gpu.requestAdapter(),
          new Promise<null>(resolve => setTimeout(() => resolve(null), 3000)),
        ]);
      } catch { /* Use WASM when no adapter is available. */ }
    }
    const target = adapter && !triedGpu ? 'webgpu' : 'wasm';
    if (target === 'webgpu') triedGpu = true;
    model = loadModel(target);
  }
  try {
    return await model;
  } catch (error) {
    if (device !== 'webgpu') { model = undefined; throw error; }
    postMessage({ type: 'progress', text: 'WebGPU unavailable. Loading CPU voice model…' });
    model = loadModel('wasm');
    try { return await model; } catch (fallbackError) { model = undefined; throw fallbackError; }
  }
}

addEventListener('message', async ({ data }) => {
  try {
    let tts = await getModel();
    postMessage({ type: 'progress', text: 'Generating audio · ' + (device === 'webgpu' ? 'WebGPU' : 'CPU') + '…' });
    const options = { voice: data.voice as GenerateOptions['voice'], speed: data.speed ?? 1 };
    let audio;
    try {
      audio = await tts.generate(data.text, options);
    } catch (error) {
      if (device !== 'webgpu') throw error;
      postMessage({ type: 'progress', text: 'WebGPU failed. Switching to CPU…' });
      model = loadModel('wasm');
      try { tts = await model; } catch (fallbackError) { model = undefined; throw fallbackError; }
      audio = await tts.generate(data.text, options);
    }
    const samples = shiftPitch(audio.audio, data.pitch ?? 0);
    postMessage({ type: 'audio', samples, sampleRate: audio.sampling_rate }, { transfer: [samples.buffer] });
  } catch {
    if (device === 'wasm') model = undefined;
    postMessage({ type: 'error' });
  }
});
