/// <reference lib="webworker" />
import { KokoroTTS, type GenerateOptions } from 'kokoro-js';
import { shiftPitch } from './pitch-shift';
let model: Promise<KokoroTTS> | undefined;
addEventListener('message', async ({ data }) => {
  try {
    model ??= KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (p) => {
        if (p.status === 'progress')
          postMessage({
            type: 'progress',
            text: 'Loading voice model ' + Math.round(p.progress) + '%',
          });
      },
    });
    const tts = await model;
    postMessage({ type: 'progress', text: 'Generating audio…' });
    const audio = await tts.generate(data.text, {
      voice: data.voice as GenerateOptions['voice'],
      speed: data.speed ?? 1,
    });
    const samples = shiftPitch(audio.audio, data.pitch ?? 0);
    postMessage(
      { type: 'audio', samples, sampleRate: audio.sampling_rate },
      { transfer: [samples.buffer] },
    );
  } catch {
    model = undefined;
    postMessage({ type: 'error' });
  }
});
