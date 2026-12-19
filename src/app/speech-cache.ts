export interface SpeechAudio {
  samples: Float32Array;
  sampleRate: number;
}

export class SpeechCache {
  private entries = new Map<string, SpeechAudio>();

  private key(text: string, voice: string, speed: number, pitch: number) {
    return JSON.stringify([text, voice, speed, pitch]);
  }

  get(text: string, voice: string, speed: number, pitch: number) {
    return this.entries.get(this.key(text, voice, speed, pitch));
  }

  put(text: string, voice: string, speed: number, pitch: number, audio: SpeechAudio) {
    const key = this.key(text, voice, speed, pitch);
    if (this.entries.has(key)) return;
    this.entries.set(key, audio);
    if (this.entries.size > 3) this.entries.delete(this.entries.keys().next().value!);
  }

  clear() {
    this.entries.clear();
  }
}
