export interface SpeechAudio {
  samples: Float32Array;
  sampleRate: number;
}

const MAX_KOKORO_FRAGMENTS = 30;

export class SpeechCache {
  private entries = new Map<string, SpeechAudio>();

  private key(text: string, voice: string, speed: number, pitch: number) {
    return JSON.stringify([text, voice, speed, pitch]);
  }

  get(text: string, voice: string, speed: number, pitch: number) {
    const key = this.key(text, voice, speed, pitch);
    const audio = this.entries.get(key);
    if (audio) {
      this.entries.delete(key);
      this.entries.set(key, audio);
    }
    return audio;
  }

  put(text: string, voice: string, speed: number, pitch: number, audio: SpeechAudio) {
    const key = this.key(text, voice, speed, pitch);
    this.entries.delete(key);
    this.entries.set(key, audio);
    if (this.entries.size > MAX_KOKORO_FRAGMENTS) this.entries.delete(this.entries.keys().next().value!);
  }

  clear() {
    this.entries.clear();
  }
}
