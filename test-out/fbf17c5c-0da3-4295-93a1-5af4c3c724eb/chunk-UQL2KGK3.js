import {
  SpeechCache,
  init_speech_cache
} from "./chunk-JVYZ4GDR.js";
import {
  Injectable,
  __decorate,
  init_core,
  init_tslib_es6
} from "./chunk-Z2GJXDSQ.js";
import {
  __async,
  __esm
} from "./chunk-3FMBEB3S.js";

// src/app/speech.service.ts
var MicrophoneError, SpeechService;
var init_speech_service = __esm({
  "src/app/speech.service.ts"() {
    "use strict";
    init_tslib_es6();
    init_core();
    init_speech_cache();
    MicrophoneError = class extends Error {
      constructor(message) {
        super(message);
      }
    };
    SpeechService = class SpeechService2 {
      asr;
      tts;
      mic;
      capture;
      node;
      playback;
      source;
      playbackTimer;
      recording = false;
      attempt = 0;
      loaded = false;
      cancelSpeak;
      playbackAttempt = 0;
      cancelRecord;
      cache = new SpeechCache();
      record(onText, status, ended) {
        return __async(this, null, function* () {
          if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
            throw new MicrophoneError("Microphone access requires HTTPS or localhost in a supported browser.");
          }
          const attempt = ++this.attempt;
          this.recording = true;
          try {
            status("Waiting for microphone permission\u2026");
            let mic;
            try {
              mic = yield navigator.mediaDevices.getUserMedia({ audio: true });
            } catch (error) {
              throw this.microphoneError(error);
            }
            if (attempt !== this.attempt || !this.recording) {
              mic.getTracks().forEach((t) => t.stop());
              return;
            }
            this.mic = mic;
            status(this.loaded ? "Starting speech recognition\u2026" : "Loading speech model\u2026");
            yield this.startRecognizer(status);
            if (attempt !== this.attempt || !this.recording)
              return;
            this.asr.onmessage = ({ data }) => {
              if (data.type === "text")
                onText(data.text);
              if (data.type === "error") {
                const error = new MicrophoneError("Speech recognition stopped. Please try the microphone again.");
                this.stopRecording();
                this.resetRecognizer();
                ended(error);
              }
            };
            this.asr.onerror = () => {
              this.stopRecording();
              this.resetRecognizer();
              ended(new MicrophoneError("The speech engine stopped. Reload the page and try again."));
            };
            this.capture = new AudioContext();
            if (!this.capture.audioWorklet) {
              throw new MicrophoneError("Audio capture is unavailable in this browser. Open the app on HTTPS or localhost.");
            }
            yield this.capture.audioWorklet.addModule(new URL("audio-capture.js", document.baseURI).toString());
            if (attempt !== this.attempt || !this.recording || !this.capture)
              return;
            this.node = new AudioWorkletNode(this.capture, "capture-processor");
            const rate = this.capture.sampleRate;
            this.node.port.onmessage = ({ data }) => {
              if (!this.recording)
                return;
              const samples = this.resample(data, rate);
              this.asr?.postMessage({ type: "samples", samples }, [samples.buffer]);
            };
            const source = this.capture.createMediaStreamSource(this.mic);
            source.connect(this.node);
            const mute = this.capture.createGain();
            mute.gain.value = 0;
            this.node.connect(mute).connect(this.capture.destination);
            yield this.capture.resume();
            if (attempt === this.attempt)
              status("Listening\u2026");
          } catch (error) {
            if (attempt !== this.attempt)
              return;
            this.stopRecording();
            if (error instanceof MicrophoneError)
              throw error;
            throw new MicrophoneError("Audio capture could not start. Check the selected microphone and try again.");
          }
        });
      }
      microphoneError(error) {
        const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : "";
        if (name === "NotAllowedError" || name === "SecurityError") {
          return new MicrophoneError("Microphone access was denied or blocked. Allow it for this site and check your device microphone permissions.");
        }
        if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          return new MicrophoneError("No microphone was found. Connect a microphone and try again.");
        }
        if (name === "NotReadableError" || name === "TrackStartError") {
          return new MicrophoneError("The microphone could not be opened. Check whether another application is using it.");
        }
        return new MicrophoneError("The browser could not open the microphone. Check the selected audio device.");
      }
      startRecognizer(status) {
        return __async(this, null, function* () {
          try {
            this.asr ??= new Worker(new URL("worker-IOA6FSUG.js", import.meta.url), { type: "module" });
          } catch {
            throw new MicrophoneError("The speech engine could not start. Reload the page and try again.");
          }
          yield new Promise((resolve, reject) => {
            const worker = this.asr;
            this.cancelRecord = () => reject(new MicrophoneError("Recording cancelled."));
            worker.onmessage = ({ data }) => {
              if (data.type === "progress")
                status(data.text);
              if (data.type === "ready") {
                this.loaded = true;
                resolve();
              }
              if (data.type === "error") {
                reject(new MicrophoneError(data.message || "The speech model could not load. Please try again."));
              }
            };
            worker.onerror = () => reject(new MicrophoneError("The speech engine could not start. Reload the page and try again."));
            worker.postMessage({ type: "init" });
          });
          this.cancelRecord = void 0;
        });
      }
      resample(input, rate) {
        if (rate === 16e3)
          return input;
        const ratio = rate / 16e3;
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
        this.cancelRecord = void 0;
        this.node?.disconnect();
        this.node = void 0;
        this.mic?.getTracks().forEach((t) => t.stop());
        this.mic = void 0;
        if (this.capture) {
          void this.capture.close().catch(() => {
          });
          this.capture = void 0;
        }
        if (this.loaded)
          this.asr?.postMessage({ type: "stop" });
        else {
          this.asr?.terminate();
          this.asr = void 0;
        }
      }
      resetRecognizer() {
        this.asr?.terminate();
        this.asr = void 0;
        this.loaded = false;
      }
      speak(text, voice, status, speed = 1, pitch = 0, ended) {
        return __async(this, null, function* () {
          this.stop();
          const attempt = ++this.playbackAttempt;
          const playback = new AudioContext();
          this.playback = playback;
          try {
            yield playback.resume();
            if (attempt !== this.playbackAttempt)
              throw new DOMException("Playback stopped.", "AbortError");
            let audio = this.cache.get(text, voice, speed, pitch);
            if (!audio) {
              audio = yield this.generate(text, voice, speed, pitch, status);
              if (attempt !== this.playbackAttempt)
                throw new DOMException("Playback stopped.", "AbortError");
              this.cancelSpeak = void 0;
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
              if (this.source !== source)
                return;
              clearTimeout(this.playbackTimer);
              this.playbackTimer = void 0;
              this.source = void 0;
              this.playback = void 0;
              source.onended = null;
              source.disconnect();
              if (playback.state !== "closed")
                void playback.close().catch(() => {
                });
              ended?.();
            };
            source.onended = finish;
            source.start();
            const checkEnd = () => {
              if (this.source !== source)
                return;
              if (playback.state === "closed" || playback.currentTime >= endTime)
                finish();
              else
                this.playbackTimer = setTimeout(checkEnd, 500);
            };
            this.playbackTimer = setTimeout(checkEnd, Math.max(100, buffer.duration * 1e3 + 100));
            status("Playing\u2026");
          } catch (error) {
            if (attempt === this.playbackAttempt) {
              this.cancelSpeak = void 0;
              this.tts?.terminate();
              this.tts = void 0;
              this.source = void 0;
              this.playback = void 0;
              void playback.close().catch(() => {
              });
            }
            throw error;
          }
        });
      }
      generate(text, voice, speed, pitch, status) {
        this.tts ??= new Worker(new URL("worker-YA7N5DRJ.js", import.meta.url), { type: "module" });
        return new Promise((resolve, reject) => {
          this.cancelSpeak = () => reject(new DOMException("Playback stopped.", "AbortError"));
          this.tts.onmessage = ({ data }) => {
            if (data.type === "progress")
              status(data.text);
            if (data.type === "audio")
              resolve(data);
            if (data.type === "error")
              reject(new Error("Speech generation failed."));
          };
          this.tts.onerror = () => reject(new Error("Speech worker failed."));
          this.tts.postMessage({ text, voice, speed, pitch });
        });
      }
      clearCache() {
        this.cache.clear();
      }
      stop() {
        ++this.playbackAttempt;
        clearTimeout(this.playbackTimer);
        this.playbackTimer = void 0;
        if (this.cancelSpeak) {
          this.cancelSpeak();
          this.cancelSpeak = void 0;
          this.tts?.terminate();
          this.tts = void 0;
        }
        try {
          this.source?.stop();
        } catch {
        }
        this.source = void 0;
        if (this.playback) {
          void this.playback.close().catch(() => {
          });
          this.playback = void 0;
        }
      }
    };
    SpeechService = __decorate([
      Injectable({ providedIn: "root" })
    ], SpeechService);
  }
});

export {
  MicrophoneError,
  SpeechService,
  init_speech_service
};
//# sourceMappingURL=chunk-UQL2KGK3.js.map
