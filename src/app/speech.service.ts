import { Injectable } from '@angular/core';
import { SpeechAudio, SpeechCache } from './speech-cache';

export class MicrophoneError extends Error {
  constructor(message: string) { super(message); }
}

@Injectable({ providedIn: 'root' })
export class SpeechService {
  private asr?: Worker;
  private tts?: Worker;
  private mic?: MediaStream;
  private capture?: AudioContext;
  private node?: AudioWorkletNode;
  private playback?: AudioContext;
  private source?: AudioBufferSourceNode;
  private playbackTimer?: ReturnType<typeof setTimeout>;
  private recording = false;
  private attempt = 0;
  private loaded = false;
  private cancelSpeak?: () => void;
  private playbackAttempt = 0;
  private cancelRecord?: () => void;
  private cache = new SpeechCache();

  async record(onText: (text: string) => void, status: (s: string) => void,
    ended: (error?: Error) => void) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new MicrophoneError('Microphone access requires HTTPS or localhost in a supported browser.');
    }
    const attempt = ++this.attempt;
    this.recording = true;
    try {
      // Request the microphone immediately, while the user is activating the button.
      status('Waiting for microphone permission…');
      let mic: MediaStream;
      try {
        mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (error) {
        throw this.microphoneError(error);
      }
      if (attempt !== this.attempt || !this.recording) {
        mic.getTracks().forEach(t => t.stop());
        return;
      }
      this.mic = mic;
      status(this.loaded ? 'Starting speech recognition…' : 'Loading speech model…');
      await this.startRecognizer(status);
      if (attempt !== this.attempt || !this.recording) return;
      this.asr!.onmessage = ({ data }) => {
        if (data.type === 'text') onText(data.text);
        if (data.type === 'error') {
          const error = new MicrophoneError('Speech recognition stopped. Please try the microphone again.');
          this.stopRecording();
          this.resetRecognizer();
          ended(error);
        }
      };
      this.asr!.onerror = () => {
        this.stopRecording();
        this.resetRecognizer();
        ended(new MicrophoneError('The speech engine stopped. Reload the page and try again.'));
      };
      this.capture = new AudioContext();
      if (!this.capture.audioWorklet) {
        throw new MicrophoneError('Audio capture is unavailable in this browser. Open the app on HTTPS or localhost.');
      }
      await this.capture.audioWorklet.addModule(new URL('audio-capture.js', document.baseURI).toString());
      if (attempt !== this.attempt || !this.recording || !this.capture) return;
      this.node = new AudioWorkletNode(this.capture, 'capture-processor');
      const rate = this.capture.sampleRate;
      this.node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
        if (!this.recording) return;
        const samples = this.resample(data, rate);
        this.asr?.postMessage({ type: 'samples', samples }, [samples.buffer]);
      };
      const source = this.capture.createMediaStreamSource(this.mic);
      source.connect(this.node);
      const mute = this.capture.createGain();
      mute.gain.value = 0;
      this.node.connect(mute).connect(this.capture.destination);
      await this.capture.resume();
      if (attempt === this.attempt) status('Listening…');
    } catch (error) {
      if (attempt !== this.attempt) return;
      this.stopRecording();
      if (error instanceof MicrophoneError) throw error;
      throw new MicrophoneError('Audio capture could not start. Check the selected microphone and try again.');
    }
  }

  private microphoneError(error: unknown): MicrophoneError {
    const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return new MicrophoneError('Microphone access was denied or blocked. Allow it for this site and check your device microphone permissions.');
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return new MicrophoneError('No microphone was found. Connect a microphone and try again.');
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return new MicrophoneError('The microphone could not be opened. Check whether another application is using it.');
    }
    return new MicrophoneError('The browser could not open the microphone. Check the selected audio device.');
  }

  private async startRecognizer(status: (s: string) => void) {
    try {
      this.asr ??= new Worker(new URL('./asr.worker', import.meta.url), { type: 'module' });
    } catch {
      throw new MicrophoneError('The speech engine could not start. Reload the page and try again.');
    }
    await new Promise<void>((resolve, reject) => {
      const worker = this.asr!;
      this.cancelRecord = () => reject(new MicrophoneError('Recording cancelled.'));
      worker.onmessage = ({ data }) => {
        if (data.type === 'progress') status(data.text);
        if (data.type === 'ready') { this.loaded = true; resolve(); }
        if (data.type === 'error') {
          reject(new MicrophoneError(data.message || 'The speech model could not load. Please try again.'));
        }
      };
      worker.onerror = () => reject(new MicrophoneError('The speech engine could not start. Reload the page and try again.'));
      worker.postMessage({ type: 'init' });
    });
    this.cancelRecord = undefined;
  }

  private resample(input: Float32Array, rate: number): Float32Array {
    if (rate === 16000) return input;
    const ratio = rate / 16000;
    const result = new Float32Array(Math.floor(input.length / ratio));
    for (let i = 0; i < result.length; i++) {
      const pos = i * ratio, lo = Math.floor(pos), fraction = pos - lo;
      result[i] = input[lo] * (1 - fraction) + (input[lo + 1] ?? input[lo]) * fraction;
    }
    return result;
  }

  stopRecording() {
    ++this.attempt;
    this.recording = false;
    this.cancelRecord?.();
    this.cancelRecord = undefined;
    this.node?.disconnect();
    this.node = undefined;
    this.mic?.getTracks().forEach(t => t.stop());
    this.mic = undefined;
    if (this.capture) {
      void this.capture.close().catch(() => {});
      this.capture = undefined;
    }
    if (this.loaded) this.asr?.postMessage({ type: 'stop' });
    else { this.asr?.terminate(); this.asr = undefined; }
  }

  private resetRecognizer() {
    this.asr?.terminate();
    this.asr = undefined;
    this.loaded = false;
  }

  async speak(text: string, voice: string, status: (s: string) => void, speed = 1, pitch = 0, ended?: () => void) {
    this.stop();
    const attempt = ++this.playbackAttempt;
    const playback = new AudioContext();
    this.playback = playback;
    try {
      await playback.resume();
      if (attempt !== this.playbackAttempt) throw new DOMException('Playback stopped.', 'AbortError');
      let audio = this.cache.get(text, voice, speed, pitch);
      if (!audio) {
        audio = await this.generate(text, voice, speed, pitch, status);
        if (attempt !== this.playbackAttempt) throw new DOMException('Playback stopped.', 'AbortError');
        this.cancelSpeak = undefined;
        this.cache.put(text, voice, speed, pitch, audio);
      }
      const buffer = playback.createBuffer(1, audio.samples.length, audio.sampleRate);
      buffer.copyToChannel(new Float32Array(audio.samples), 0);
      const source = playback.createBufferSource();
      this.source = source;
      source.buffer = buffer;
      source.connect(playback.destination);
      const endTime = playback.currentTime + buffer.duration;
      const finish = () => {
        if (this.source !== source) return;
        clearTimeout(this.playbackTimer);
        this.playbackTimer = undefined;
        this.source = undefined;
        this.playback = undefined;
        source.onended = null;
        source.disconnect();
        if (playback.state !== 'closed') void playback.close().catch(() => {});
        ended?.();
      };
      source.onended = finish;
      source.start();
      // Some browsers can delay or omit the Web Audio ended event.
      const checkEnd = () => {
        if (this.source !== source) return;
        if (playback.state === 'closed' || playback.currentTime >= endTime) finish();
        else this.playbackTimer = setTimeout(checkEnd, 500);
      };
      this.playbackTimer = setTimeout(checkEnd, Math.max(100, buffer.duration * 1000 + 100));
      status('Playing…');
    } catch (error) {
      if (attempt === this.playbackAttempt) {
        this.cancelSpeak = undefined;
        this.tts?.terminate();
        this.tts = undefined;
        this.source = undefined;
        this.playback = undefined;
        void playback.close().catch(() => {});
      }
      throw error;
    }
  }

  private generate(text: string, voice: string, speed: number, pitch: number, status: (s: string) => void) {
    this.tts ??= new Worker(new URL('./tts.worker', import.meta.url), { type: 'module' });
    return new Promise<SpeechAudio>((resolve, reject) => {
      this.cancelSpeak = () => reject(new DOMException('Playback stopped.', 'AbortError'));
      this.tts!.onmessage = ({ data }) => {
        if (data.type === 'progress') status(data.text);
        if (data.type === 'audio') resolve(data);
        if (data.type === 'error') reject(new Error('Speech generation failed.'));
      };
      this.tts!.onerror = () => reject(new Error('Speech worker failed.'));
      this.tts!.postMessage({ text, voice, speed, pitch });
    });
  }

  clearCache() {
    this.cache.clear();
  }

  stop() {
    ++this.playbackAttempt;
    clearTimeout(this.playbackTimer);
    this.playbackTimer = undefined;
    if (this.cancelSpeak) {
      this.cancelSpeak();
      this.cancelSpeak = undefined;
      this.tts?.terminate();
      this.tts = undefined;
    }
    try { this.source?.stop(); } catch { /* Already stopped. */ }
    this.source = undefined;
    if (this.playback) { void this.playback.close().catch(() => {}); this.playback = undefined; }
  }
}
