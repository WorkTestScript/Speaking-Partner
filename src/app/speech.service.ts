import { Injectable } from '@angular/core';
import { SpeechAudio, SpeechCache } from './speech-cache';
import { browserRecognition, BrowserRecognition, recognitionError, splitGoogleText } from './browser-speech';
import { Settings } from './models';
import { splitKokoroText } from './tts-chunks';
import { refineTranscriptSuffix } from './dictation-formatter';

export class MicrophoneError extends Error {
  constructor(message: string) { super(message); }
}

@Injectable({ providedIn: 'root' })
export class SpeechService {
  private readonly onPageHide = () => this.dispose();
  private asr?: Worker;
  private offlineAsr?: Worker;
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
  private browserAsr?: BrowserRecognition;
  private browserStartTimer?: ReturnType<typeof setTimeout>;
  private googleAudio?: HTMLAudioElement;
  private cancelGoogle?: () => void;
  private streamSources = new Set<AudioBufferSourceNode>();
  private streamTimers = new Set<ReturnType<typeof setTimeout>>();
  private cancelStream?: () => void;

  constructor() {
    window.addEventListener('pagehide', this.onPageHide);
  }

  private dispose() {
    this.stop();
    this.stopRecording();
    this.clearCache();
    this.tts?.terminate();
    this.tts = undefined;
    this.resetRecognizer();
  }

  ngOnDestroy() {
    window.removeEventListener('pagehide', this.onPageHide);
    this.dispose();
  }

  async record(onText: (text: string) => void, status: (s: string) => void,
    ended: (error?: Error) => void, engine: Settings['asrEngine'] = 'local', ready?: () => void,
    language: Settings['language'] = 'en') {
    if (engine === 'browser' || language === 'uk') {
      this.recordWithBrowser(onText, status, ended, ready, language);
      return;
    }
    return this.recordLocally(onText, status, ended, ready);
  }

  private recordWithBrowser(onText: (text: string) => void, status: (s: string) => void,
    ended: (error?: Error) => void, ready?: () => void, language: Settings['language'] = 'en') {
    if (!window.isSecureContext) {
      throw new MicrophoneError('Speech recognition requires HTTPS or localhost.');
    }
    const recognition = browserRecognition();
    if (!recognition) {
      throw new MicrophoneError('This browser does not support speech recognition. Select the local model in Settings.');
    }
    this.stopRecording();
    this.browserAsr = recognition;
    recognition.lang = language === 'uk' ? 'uk-UA' : 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;
    let receivedText = false;
    this.browserStartTimer = setTimeout(() => {
      if (this.browserAsr !== recognition) return;
      this.releaseBrowserRecognition(recognition);
      ended(new MicrophoneError('The browser speech service did not start. Check microphone permissions and internet access, or select the local model.'));
    }, 12000);
    recognition.onstart = () => {
      if (this.browserAsr === recognition) {
        ready?.();
        clearTimeout(this.browserStartTimer);
        status(language === 'uk' ? 'Слухаю українською…' : 'Listening · Speak in English (US)…');
        this.browserStartTimer = setTimeout(() => {
          if (this.browserAsr !== recognition || receivedText) return;
          this.releaseBrowserRecognition(recognition);
          ended(new MicrophoneError('No transcript was received. Check your selected microphone, browser permissions and internet connection.'));
        }, 20000);
      }
    };
    recognition.onaudiostart = () => {
      if (this.browserAsr === recognition) {
        ready?.();
        status(language === 'uk' ? 'Мікрофон активний · Говоріть українською…' : 'Microphone active · Speak in English (US)…');
      }
    };
    recognition.onspeechstart = () => {
      if (this.browserAsr === recognition) status('Speech detected · Waiting for text…');
    };
    recognition.onresult = (event) => {
      if (this.browserAsr !== recognition) return;
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        parts.push(event.results[i][0].transcript.trim());
      }
      const text = parts.filter(Boolean).join(' ');
      if (text) {
        receivedText = true;
        clearTimeout(this.browserStartTimer);
        status('Listening · Transcript received');
        onText(text);
      }
    };
    recognition.onerror = (event) => {
      if (this.browserAsr !== recognition) return;
      this.releaseBrowserRecognition(recognition);
      ended(new MicrophoneError(event.error === 'no-speech'
        ? 'No speech was detected. Check your microphone and try again.'
        : recognitionError(event.error)));
    };
    recognition.onend = () => {
      if (this.browserAsr !== recognition) return;
      this.releaseBrowserRecognition(recognition);
      ended(receivedText ? undefined : new MicrophoneError('No speech was detected. Check your microphone and try again.'));
    };
    try {
      status('Starting browser speech recognition…');
      recognition.start();
    } catch {
      this.releaseBrowserRecognition(recognition);
      throw new MicrophoneError('Browser speech recognition could not start. Check microphone permissions.');
    }
  }

  private releaseBrowserRecognition(recognition: BrowserRecognition) {
    clearTimeout(this.browserStartTimer);
    this.browserStartTimer = undefined;
    this.browserAsr = undefined;
    recognition.onstart = recognition.onresult = recognition.onerror = recognition.onend = null;
    recognition.onaudiostart = recognition.onspeechstart = null;
    try { recognition.abort(); } catch { /* Already stopped. */ }
  }

  private async recordLocally(onText: (text: string) => void, status: (s: string) => void,
    ended: (error?: Error) => void, ready?: () => void) {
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
      let latest = '';
      let refinement: { source: string; text: string } | undefined;
      this.asr!.onmessage = ({ data }) => {
        if (data.type === 'text' && data.text !== latest) {
          latest = data.text;
          if (refinement && latest.startsWith(refinement.source)) {
            onText(refinement.text + latest.slice(refinement.source.length));
          } else {
            refinement = undefined;
            onText(latest);
          }
        }
        if (data.type === 'refine') {
          try {
            if (!this.offlineAsr) {
              const worker = new Worker(new URL('./asr-offline.worker', import.meta.url), { type: 'module' });
              this.offlineAsr = worker;
              worker.onmessage = ({ data: result }) => {
                if (!this.recording || this.offlineAsr !== worker) return;
                if (result.type === 'progress') status(result.text);
                if (result.type === 'result' && result.source === latest) {
                  const text = refineTranscriptSuffix(latest, result.text);
                  refinement = { source: latest, text };
                  onText(text);
                  status('Listening…');
                }
                if (result.type === 'unavailable') {
                  status('Listening · Additional punctuation model unavailable');
                }
              };
              worker.onerror = () => {
                worker.terminate();
                if (this.offlineAsr === worker) this.offlineAsr = undefined;
              };
            }
            this.offlineAsr.postMessage(data, [data.samples.buffer]);
          } catch { /* Streaming recognition remains available. */ }
        }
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
      if (attempt === this.attempt) {
        ready?.();
        status('Listening…');
      }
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
    if (this.browserAsr) this.releaseBrowserRecognition(this.browserAsr);
    ++this.attempt;
    this.recording = false;
    this.offlineAsr?.terminate();
    this.offlineAsr = undefined;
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

  async speak(text: string, voice: string, status: (s: string) => void, speed = 1, pitch = 0, ended?: () => void,
    engine: Settings['ttsEngine'] = 'kokoro', language: Settings['language'] = 'en') {
    this.stop();
    if (engine === 'google' || language === 'uk') {
      await this.speakWithGoogle(text, speed, status, ended, language);
      return;
    }
    const chunks = splitKokoroText(text);
    if (chunks.length > 1) {
      await this.speakKokoroStream(chunks, voice, speed, pitch, status, ended);
      return;
    }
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

  private async speakKokoroStream(chunks: string[], voice: string, speed: number, pitch: number,
    status: (s: string) => void, ended?: () => void) {
    const attempt = ++this.playbackAttempt;
    const playback = new AudioContext();
    this.playback = playback;
    try {
      await playback.resume();
      if (attempt !== this.playbackAttempt) throw new DOMException('Playback stopped.', 'AbortError');
      await new Promise<void>((resolve, reject) => {
        let nextTime = playback.currentTime;
        let generated = false;
        const finish = () => {
          if (!generated || this.streamSources.size || attempt !== this.playbackAttempt) return;
          this.cancelStream = undefined;
          this.playback = undefined;
          void playback.close().catch(() => {});
          ended?.();
          resolve();
        };
        this.cancelStream = () => reject(new DOMException('Playback stopped.', 'AbortError'));
        const produce = async () => {
          for (const chunk of chunks) {
            // Limit the amount of audio queued ahead of playback.
            while (nextTime - playback.currentTime > 8 && attempt === this.playbackAttempt) {
              await new Promise(resolve => setTimeout(resolve, 250));
            }
            if (attempt !== this.playbackAttempt) return;
            let audio = this.cache.get(chunk, voice, speed, pitch);
            if (!audio) {
              audio = await this.generate(chunk, voice, speed, pitch, status);
              if (attempt !== this.playbackAttempt) return;
              this.cancelSpeak = undefined;
              this.cache.put(chunk, voice, speed, pitch, audio);
            }
            if (attempt !== this.playbackAttempt) return;
            const buffer = playback.createBuffer(1, audio.samples.length, audio.sampleRate);
            buffer.copyToChannel(new Float32Array(audio.samples), 0);
            const source = playback.createBufferSource();
            source.buffer = buffer;
            source.connect(playback.destination);
            this.streamSources.add(source);
            let timer: ReturnType<typeof setTimeout>;
            const complete = () => {
              if (!this.streamSources.delete(source)) return;
              clearTimeout(timer);
              this.streamTimers.delete(timer);
              source.onended = null;
              source.disconnect();
              finish();
            };
            source.onended = complete;
            const start = Math.max(nextTime, playback.currentTime + 0.03);
            source.start(start);
            nextTime = start + buffer.duration;
            const checkEnd = () => {
              if (!this.streamSources.has(source)) return;
              if (playback.state === 'closed' || playback.currentTime >= start + buffer.duration) complete();
              else {
                this.streamTimers.delete(timer);
                timer = setTimeout(checkEnd, 500);
                this.streamTimers.add(timer);
              }
            };
            timer = setTimeout(checkEnd, Math.max(100, (nextTime - playback.currentTime) * 1000 + 100));
            this.streamTimers.add(timer);
            status('Playing · Generating next segment…');
          }
          generated = true;
          finish();
        };
        void produce().catch(reject);
      });
    } catch (error) {
      if (attempt === this.playbackAttempt) this.stop();
      throw error;
    }
  }

  private speakWithGoogle(text: string, speed: number, status: (s: string) => void, ended?: () => void,
    language: Settings['language'] = 'en') {
    const chunks = splitGoogleText(text);
    if (!chunks.length) { ended?.(); return Promise.resolve(); }
    return new Promise<void>((resolve, reject) => {
      let index = 0;
      let audio = new Audio();
      let prefetched: HTMLAudioElement | undefined;
      const url = (chunk: string) => 'https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' +
        (language === 'uk' ? 'uk' : 'en-US') + '&q=' + encodeURIComponent(chunk);
      const prepare = (element: HTMLAudioElement, chunk: string) => {
        element.preload = 'auto';
        element.defaultPlaybackRate = speed;
        element.playbackRate = speed;
        element.src = url(chunk);
        element.load();
      };
      this.googleAudio = audio;
      const cleanup = () => {
        for (const element of [audio, prefetched]) {
          if (!element) continue;
          element.onended = element.onerror = null;
          element.pause();
          element.removeAttribute('src');
          element.load();
        }
        this.googleAudio = undefined;
        this.cancelGoogle = undefined;
      };
      this.cancelGoogle = () => {
        cleanup();
        reject(new DOMException('Playback stopped.', 'AbortError'));
      };
      const fail = () => {
        if (this.googleAudio !== audio && this.googleAudio !== prefetched) return;
        cleanup();
        reject(new Error('Google Translate audio is unavailable. Check your connection or select Kokoro in Settings.'));
      };
      const preloadNext = () => {
        if (index + 1 < chunks.length && !prefetched) {
          prefetched = new Audio();
          prefetched.onerror = fail;
          prepare(prefetched, chunks[index + 1]);
        }
      };
      const advance = () => {
        if (!prefetched) {
          cleanup();
          ended?.();
          resolve();
          return;
        }
        audio.onended = audio.onerror = null;
        audio.pause();
        audio.removeAttribute('src');
        audio = prefetched;
        prefetched = undefined;
        index++;
        this.googleAudio = audio;
        audio.onended = advance;
        audio.onerror = fail;
        preloadNext();
        audio.playbackRate = speed;
        void audio.play().catch(fail);
      };
      audio.onended = advance;
      audio.onerror = fail;
      status('Playing Google Translate audio…');
      prepare(audio, chunks[0]);
      preloadNext();
      void audio.play().catch(fail);
    });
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
    this.cancelGoogle?.();
    ++this.playbackAttempt;
    this.cancelStream?.();
    this.cancelStream = undefined;
    for (const source of this.streamSources) {
      source.onended = null;
      try { source.stop(); source.disconnect(); } catch { /* Already stopped. */ }
    }
    this.streamSources.clear();
    for (const timer of this.streamTimers) clearTimeout(timer);
    this.streamTimers.clear();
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
